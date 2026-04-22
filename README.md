# GitHub Profile Analyzer

> Decode any developer in seconds.

A full-stack web app that fetches a GitHub user's public profile, repos, and contribution activity, then generates an AI-written "Developer Persona" using Claude. Built as a portfolio piece — every detail is meant to reflect production-quality work.

> _Add screenshot here._

![Stack](https://img.shields.io/badge/stack-Flask%20%2B%20Vanilla%20JS-58a6ff)
![AI](https://img.shields.io/badge/AI-Claude%20Opus%204.7-bc8cff)
![Deploy](https://img.shields.io/badge/deploy-Vercel-black)
![License](https://img.shields.io/badge/license-MIT-3fb950)

## Features

- Profile card with avatar, bio, location, account age, and follower stats
- Animated stat counters: total stars, total forks, unique languages, most active year
- Interactive donut chart of language usage (Chart.js)
- Top 6 repositories ranked by a complexity score
- 12-month contribution heatmap (GitHub GraphQL)
- AI-generated "Developer Persona" via Anthropic's Claude API with adaptive thinking
- Dark terminal aesthetic with neon accents, custom animations, and a typewriter persona reveal
- Friendly error handling: 404s, rate limits, invalid usernames, AI failures all show inline messages
- Mobile-first responsive layout (375px+)
- Accessible (keyboard navigable, ARIA live regions, alt text, color contrast)

## Tech Stack

| Layer       | Tech                                              |
|-------------|---------------------------------------------------|
| Backend     | Python 3.11+, Flask, httpx                        |
| AI          | Anthropic Claude API (`claude-opus-4-7`)          |
| Frontend    | HTML5, custom CSS3 (no framework), vanilla ES6 modules |
| Charts      | Chart.js 4 (via CDN)                              |
| Fonts       | Syne + DM Mono (Google Fonts)                     |
| Deployment  | Vercel (serverless Python)                        |

## Local Development

### Prerequisites

- Python 3.11+
- A GitHub Personal Access Token with `read:user` scope ([generate one](https://github.com/settings/tokens))
- An Anthropic API key ([get one](https://console.anthropic.com/))

### Setup

```bash
# Clone
git clone <your-repo-url>
cd github-profile-analyzer

# Create virtual environment
python -m venv venv
source venv/bin/activate            # macOS/Linux
# or: venv\Scripts\activate         # Windows

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env and fill in GITHUB_TOKEN and ANTHROPIC_API_KEY
```

### Run

```bash
flask --app api.index run --debug
```

Open <http://localhost:5000>.

## Deployment (Vercel)

1. Push the repo to GitHub.
2. Go to [vercel.com](https://vercel.com) and import the repository.
3. In the project's **Settings → Environment Variables**, add:
   - `GITHUB_TOKEN` — your PAT
   - `ANTHROPIC_API_KEY` — your Anthropic key
4. Deploy. Vercel auto-detects `vercel.json` and uses `@vercel/python` to build the serverless function at `api/index.py`.

No additional build step is required.

## Environment Variables

| Name                | Required | Description                                           |
|---------------------|----------|-------------------------------------------------------|
| `GITHUB_TOKEN`      | Yes      | GitHub PAT with `read:user` scope. Without it the contribution heatmap will not load and the unauthenticated rate limit (60 req/hr) will likely be exceeded. |
| `ANTHROPIC_API_KEY` | No       | Anthropic API key. If absent, the dashboard renders without the AI persona. |

## API

### `POST /api/analyze`

**Request:**
```json
{ "username": "torvalds" }
```

**Response (200):**
```json
{
  "profile": { ... },
  "languages": { "C": 12345, "Python": 6789, ... },
  "top_repos": [ { "name": "...", "complexity_score": 42.0, ... } ],
  "contributions": { "weeks": [...], "total": 1234 },
  "stats": {
    "total_stars": 0,
    "total_forks": 0,
    "unique_languages": 0,
    "most_active_year": 2024
  },
  "persona": "string or null"
}
```

**Error responses:**

| Code | `error`              | Meaning                                       |
|------|----------------------|-----------------------------------------------|
| 400  | `empty_username`     | No username submitted                         |
| 400  | `invalid_username`   | Contains characters outside `[a-zA-Z0-9-]`    |
| 401  | `unauthorized`       | `GITHUB_TOKEN` is invalid                     |
| 404  | `user_not_found`     | GitHub returned 404                           |
| 429  | `rate_limited`       | GitHub rate limit hit                         |
| 502  | `github_unavailable` | Network or GitHub upstream error              |
| 500  | `server_error`       | Catch-all                                     |

## Rate Limits

- **GitHub** — 5,000 requests/hour authenticated. Each `/analyze` call uses ~3 + N requests, where N is the number of repos we fetch language data for (capped at 20).
- **Anthropic** — varies by plan. The persona request is one short call per analysis (~600 tokens output max).

## Known Limitations

- We fetch up to 100 repos per user (GitHub's per-page max). Users with hundreds of repos will have slightly undercounted star totals.
- "Most active year" is derived from `pushed_at`, which a rebase can update — it's a rough proxy, not a true contribution-year metric.
- The contribution heatmap requires `GITHUB_TOKEN`; without it that section shows a fallback message.

## License

MIT
