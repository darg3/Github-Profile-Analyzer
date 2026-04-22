import os
import re
import logging
from collections import Counter
from datetime import datetime, timezone

import httpx
from anthropic import Anthropic, APIError as AnthropicAPIError
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "")
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")

GITHUB_API = "https://api.github.com"
GITHUB_GRAPHQL = "https://api.github.com/graphql"
USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9-]{1,39}$")
HTTP_TIMEOUT = 20.0
LANG_FETCH_LIMIT = 20
TOP_REPOS_COUNT = 6

app = Flask(
    __name__,
    template_folder="../templates",
    static_folder="../static",
    static_url_path="/static",
)

anthropic_client = Anthropic(api_key=ANTHROPIC_API_KEY) if ANTHROPIC_API_KEY else None


def github_headers():
    headers = {
        "Accept": "application/vnd.github.v3+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if GITHUB_TOKEN:
        headers["Authorization"] = f"token {GITHUB_TOKEN}"
    return headers


def fetch_user(client: httpx.Client, username: str) -> dict:
    r = client.get(f"{GITHUB_API}/users/{username}", headers=github_headers())
    r.raise_for_status()
    return r.json()


def fetch_repos(client: httpx.Client, username: str) -> list:
    r = client.get(
        f"{GITHUB_API}/users/{username}/repos",
        params={"per_page": 100, "sort": "updated", "type": "owner"},
        headers=github_headers(),
    )
    r.raise_for_status()
    return [repo for repo in r.json() if not repo.get("fork")]


def fetch_languages_aggregate(client: httpx.Client, repos: list) -> dict:
    totals: Counter = Counter()
    for repo in repos[:LANG_FETCH_LIMIT]:
        url = repo.get("languages_url")
        if not url:
            continue
        try:
            r = client.get(url, headers=github_headers())
            r.raise_for_status()
            for lang, bytes_count in r.json().items():
                totals[lang] += bytes_count
        except httpx.HTTPError as e:
            log.warning("Failed to fetch languages for %s: %s", repo.get("name"), e)
    return dict(totals)


def fetch_contributions(client: httpx.Client, username: str) -> dict:
    if not GITHUB_TOKEN:
        return {"weeks": [], "total": 0}

    query = """
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
    """
    try:
        r = client.post(
            GITHUB_GRAPHQL,
            json={"query": query, "variables": {"login": username}},
            headers={**github_headers(), "Content-Type": "application/json"},
        )
        r.raise_for_status()
        data = r.json()
        cal = data["data"]["user"]["contributionsCollection"]["contributionCalendar"]
        return {"weeks": cal["weeks"], "total": cal["totalContributions"]}
    except (httpx.HTTPError, KeyError, TypeError) as e:
        log.warning("Failed to fetch contributions for %s: %s", username, e)
        return {"weeks": [], "total": 0}


def calculate_stats(repos: list) -> dict:
    total_stars = sum(r.get("stargazers_count", 0) for r in repos)
    total_forks = sum(r.get("forks_count", 0) for r in repos)
    unique_languages = len({r["language"] for r in repos if r.get("language")})

    years = [r["pushed_at"][:4] for r in repos if r.get("pushed_at")]
    most_active_year = int(Counter(years).most_common(1)[0][0]) if years else 0

    return {
        "total_stars": total_stars,
        "total_forks": total_forks,
        "unique_languages": unique_languages,
        "most_active_year": most_active_year,
    }


def complexity_score(repo: dict) -> float:
    return (
        repo.get("stargazers_count", 0) * 2
        + repo.get("forks_count", 0) * 3
        + repo.get("watchers_count", 0)
        + (5 if repo.get("has_issues") else 0)
        + repo.get("size", 0) / 100
    )


def top_complex_repos(repos: list) -> list:
    scored = sorted(repos, key=complexity_score, reverse=True)[:TOP_REPOS_COUNT]
    return [
        {
            "name": r["name"],
            "full_name": r["full_name"],
            "html_url": r["html_url"],
            "description": (r.get("description") or "")[:100],
            "language": r.get("language"),
            "stargazers_count": r.get("stargazers_count", 0),
            "forks_count": r.get("forks_count", 0),
            "watchers_count": r.get("watchers_count", 0),
            "topics": r.get("topics", []),
            "updated_at": r.get("updated_at"),
            "complexity_score": round(complexity_score(r), 1),
        }
        for r in scored
    ]


def build_persona_prompt(profile: dict, stats: dict, languages: dict, top_repos: list) -> str:
    created = profile.get("created_at", "")
    years = 0
    if created:
        try:
            created_dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
            years = (datetime.now(timezone.utc) - created_dt).days // 365
        except ValueError:
            years = 0

    top_langs = ", ".join(
        name for name, _ in sorted(languages.items(), key=lambda kv: kv[1], reverse=True)[:5]
    ) or "none detected"

    starred = max(top_repos, key=lambda r: r["stargazers_count"], default=None)
    starred_line = (
        f"{starred['name']} ({starred['stargazers_count']} stars) — {starred['description'] or 'no description'}"
        if starred else "none"
    )
    recent = ", ".join(r["name"] for r in top_repos[:5]) or "none"

    return (
        "You are a witty but insightful developer analyst. Based on the following GitHub profile data, "
        "write a 3-sentence \"Developer Persona\" that captures this developer's style, strengths, and "
        "personality. Be specific — reference their actual languages and projects. Be engaging, not generic. "
        "End with one sentence predicting what kind of team or role they'd thrive in.\n\n"
        "GitHub Data:\n"
        f"- Username: {profile.get('login', 'unknown')}\n"
        f"- Account age: {years} years\n"
        f"- Top languages: {top_langs}\n"
        f"- Most starred repo: {starred_line}\n"
        f"- Total public repos: {profile.get('public_repos', 0)}\n"
        f"- Total stars earned: {stats['total_stars']}\n"
        f"- Bio: {profile.get('bio') or 'none'}\n"
        f"- Recent activity: {recent}\n\n"
        "Respond with only the persona paragraph. No headers, no bullet points."
    )


def generate_persona(prompt: str) -> str | None:
    if not anthropic_client:
        log.warning("Anthropic client not configured; skipping persona generation")
        return None
    try:
        msg = anthropic_client.messages.create(
            model="claude-opus-4-7",
            max_tokens=600,
            thinking={"type": "adaptive"},
            messages=[{"role": "user", "content": prompt}],
        )
        for block in msg.content:
            if block.type == "text":
                return block.text.strip()
        return None
    except AnthropicAPIError as e:
        log.error("Anthropic API error: %s", e)
        return None
    except Exception as e:
        log.error("Unexpected error generating persona: %s", e)
        return None


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/analyze", methods=["POST"])
def analyze():
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()

    if not username:
        return jsonify({"error": "empty_username"}), 400
    if not USERNAME_PATTERN.fullmatch(username):
        return jsonify({"error": "invalid_username"}), 400

    try:
        with httpx.Client(timeout=HTTP_TIMEOUT) as client:
            try:
                profile = fetch_user(client, username)
            except httpx.HTTPStatusError as e:
                status = e.response.status_code
                if status == 404:
                    return jsonify({"error": "user_not_found"}), 404
                if status == 403 and e.response.headers.get("X-RateLimit-Remaining") == "0":
                    return jsonify({"error": "rate_limited"}), 429
                if status == 401:
                    return jsonify({"error": "unauthorized"}), 401
                raise

            try:
                repos = fetch_repos(client, username)
            except httpx.HTTPStatusError as e:
                if e.response.status_code == 403 and e.response.headers.get("X-RateLimit-Remaining") == "0":
                    return jsonify({"error": "rate_limited"}), 429
                raise

            languages = fetch_languages_aggregate(client, repos)
            contributions = fetch_contributions(client, username)

        stats = calculate_stats(repos)
        top_repos = top_complex_repos(repos)
        persona_prompt = build_persona_prompt(profile, stats, languages, top_repos)
        persona = generate_persona(persona_prompt)

        return jsonify({
            "profile": {
                "login": profile.get("login"),
                "name": profile.get("name"),
                "avatar_url": profile.get("avatar_url"),
                "html_url": profile.get("html_url"),
                "bio": profile.get("bio"),
                "location": profile.get("location"),
                "company": profile.get("company"),
                "blog": profile.get("blog"),
                "created_at": profile.get("created_at"),
                "public_repos": profile.get("public_repos"),
                "followers": profile.get("followers"),
                "following": profile.get("following"),
            },
            "languages": languages,
            "top_repos": top_repos,
            "contributions": contributions,
            "stats": stats,
            "persona": persona,
        })

    except httpx.HTTPError as e:
        log.error("HTTP error during analysis: %s", e)
        return jsonify({"error": "github_unavailable"}), 502
    except Exception as e:
        log.exception("Unhandled error during analysis: %s", e)
        return jsonify({"error": "server_error"}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
