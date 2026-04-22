# GitHub Profile Analyzer — Full Project Specification
> **For Claude Code:** Read this entire document before writing a single line of code. All decisions about stack, structure, deployment, styling, and features are defined here. Follow them precisely.

---

## 1. Project Overview

**App Name:** GitHub Profile Analyzer  
**Tagline:** *"Decode any developer in seconds."*  
**Type:** Full-stack web application  
**Deployment Target:** **Vercel** (structure the entire project for Vercel from day one — see Section 6)

A user enters any GitHub username and receives a rich, animated dashboard showing:
- Language usage breakdown (interactive donut chart)
- Contribution and activity patterns
- Repository complexity scores
- Star power and community reach
- An AI-generated "Developer Persona" — a short, witty, insightful paragraph summarizing who this developer is based on their public data

This is a **portfolio-grade project** built to impress hiring managers. Every detail — code quality, UI polish, error handling, and deployment — should reflect a developer who ships real products.

---

## 2. Tech Stack

### Frontend
| Layer | Technology |
|---|---|
| Markup | HTML5 (semantic) |
| Styling | CSS3 (custom properties, Flexbox, Grid, animations) — **no CSS frameworks** |
| Scripting | Vanilla JavaScript (ES6+ modules) |
| Charts | [Chart.js](https://www.chartjs.org/) via CDN |
| Fonts | Google Fonts — choose something distinctive (e.g. `DM Mono` + `Syne`) |

### Backend
| Layer | Technology |
|---|---|
| Runtime | Python 3.11+ |
| Framework | Flask |
| HTTP Client | `httpx` (async-capable, modern replacement for requests) |
| AI Integration | Anthropic Claude API (`anthropic` Python SDK) — `claude-sonnet-4-20250514` model |
| Environment | `python-dotenv` for local `.env` management |
| WSGI | Gunicorn (for production) |

### Deployment
| Layer | Technology |
|---|---|
| Platform | **Vercel** |
| Config | `vercel.json` at project root |
| Serverless | Flask runs as a Vercel Serverless Function via `api/index.py` |
| Environment Vars | Set `GITHUB_TOKEN` and `ANTHROPIC_API_KEY` in Vercel dashboard |

---

## 3. File & Folder Structure

Structure the project exactly like this from the start. Vercel requires the Flask entry point at `api/index.py`.

```
github-profile-analyzer/
│
├── api/
│   └── index.py              # Flask app entry point (Vercel serverless)
│
├── static/
│   ├── css/
│   │   └── style.css         # All styles
│   ├── js/
│   │   ├── main.js           # UI logic, fetch calls, DOM updates
│   │   ├── charts.js         # Chart.js rendering functions
│   │   └── animations.js     # Entrance animations, loaders
│   └── assets/
│       └── favicon.svg       # Simple SVG favicon (code icon or octocat-inspired)
│
├── templates/
│   └── index.html            # Single-page HTML template
│
├── requirements.txt          # Python dependencies
├── vercel.json               # Vercel deployment configuration
├── .env.example              # Template for environment variables (no secrets)
├── .gitignore                # Ignore .env, __pycache__, venv
└── README.md                 # Setup and deployment instructions
```

---

## 4. Feature Specifications

### 4.1 Search Bar (Hero Section)
- Full-width centered hero with the app name and tagline
- A single text input for GitHub username + a "Analyze" button
- On submit: validate input is non-empty, strip whitespace, show loading state
- Keyboard accessible: pressing `Enter` triggers analysis
- Show inline error if username is blank or contains invalid characters

### 4.2 Loading State
- Replace the results area with an animated loading sequence
- Show 3–4 rotating status messages while waiting, e.g.:
  - *"Fetching repositories..."*
  - *"Crunching contribution data..."*
  - *"Generating developer persona..."*
- Use a CSS skeleton loader or pulse animation — no spinning GIF

### 4.3 Profile Card
Display the following from the GitHub Users API:
- Avatar image (circular, with a subtle glow or border effect)
- Full name and username (`@handle`)
- Bio (if available)
- Location, company, blog/website (if available)
- Account creation year: *"Coding since 2019"*
- Public repos count, followers, following
- A "View on GitHub" button (opens profile in new tab)

### 4.4 Stats Bar (4 Key Metrics)
A horizontal row of 4 animated stat cards:
1. **Total Stars** — sum of `stargazers_count` across all repos
2. **Total Forks** — sum of `forks_count` across all repos
3. **Languages Used** — count of unique languages across repos
4. **Most Active Year** — derived from repo `pushed_at` dates

Each card animates its number counting up from 0 on load (JS counter animation).

### 4.5 Language Breakdown (Donut Chart)
- Fetch languages from each repo using `/repos/{owner}/{repo}/languages`
- Aggregate byte counts per language across all repos
- Render as an animated **donut chart** using Chart.js
- Show top 6 languages; group the rest as "Other"
- Display a legend with language name + percentage
- Color palette: use GitHub's official language colors where possible (hardcode the top 20 most common)

### 4.6 Repository Complexity Scores
Display the **top 6 repos** sorted by a calculated "Complexity Score":

**Complexity Score Formula:**
```
score = (stars × 2) + (forks × 3) + (watchers × 1) + (has_issues ? 5 : 0) + (size / 100)
```

For each repo card show:
- Repo name (linked to GitHub)
- Description (truncated to 100 chars)
- Primary language with color dot
- Stars, forks, watchers counts
- Complexity score badge
- Topics/tags (if any)
- Last updated date (formatted as *"Updated 3 days ago"* using relative time)

### 4.7 Contribution Activity Heatmap
- Fetch the last 12 months of contribution data from the GitHub GraphQL API (`/graphql`)
- Render a simple CSS Grid-based contribution calendar (similar to GitHub's)
- Color intensity based on contribution count (4 shades + empty)
- Show month labels along the top
- Tooltip on hover showing date + count

> **Note:** This requires a GitHub Personal Access Token with `read:user` scope. Store as `GITHUB_TOKEN` in environment variables.

### 4.8 AI Developer Persona (The Showstopper Feature)
This is the most impressive feature. After all GitHub data is fetched:

**Backend logic (Flask):**
1. Compile a structured summary of the user's data: top languages, repo names/descriptions, star counts, activity patterns, account age, bio
2. Send to Anthropic Claude API with a carefully crafted prompt (see below)
3. Return the generated persona text to the frontend

**Prompt to send to Claude (build this in Flask):**
```
You are a witty but insightful developer analyst. Based on the following GitHub profile data, write a 3-sentence "Developer Persona" that captures this developer's style, strengths, and personality. Be specific — reference their actual languages and projects. Be engaging, not generic. End with one sentence predicting what kind of team or role they'd thrive in.

GitHub Data:
- Username: {username}
- Account age: {years} years
- Top languages: {languages}
- Most starred repo: {repo_name} ({stars} stars) — {description}
- Total public repos: {repo_count}
- Total stars earned: {total_stars}
- Bio: {bio}
- Recent activity: {recent_repos}

Respond with only the persona paragraph. No headers, no bullet points.
```

**Frontend display:**
- Show in a distinct "Persona" card with a subtle gradient background
- Animate the text typing in character by character (typewriter effect using JS)
- Label it clearly: *"AI Developer Persona"* with a small ✦ or sparkle icon
- Add a small disclaimer: *"Generated by Claude AI based on public GitHub data"*

### 4.9 Error Handling
Handle all of these gracefully with friendly UI messages (not raw errors):
- Username not found (GitHub 404) → *"No developer found with that username."*
- GitHub API rate limit hit → *"GitHub rate limit reached. Try again in a few minutes."*
- Anthropic API failure → Show the rest of the dashboard but replace persona with *"Persona unavailable right now."*
- Network error → *"Connection issue. Check your internet and try again."*
- Empty username submitted → Shake animation on the input field

---

## 5. Backend API Specification (`api/index.py`)

### Flask Routes

#### `GET /`
Serves `index.html` template.

#### `POST /api/analyze`
**Request body (JSON):**
```json
{ "username": "torvalds" }
```

**Response body (JSON):**
```json
{
  "profile": { ... },         
  "repos": [ ... ],           
  "languages": { ... },       
  "top_repos": [ ... ],       
  "contributions": { ... },   
  "persona": "string",        
  "stats": {
    "total_stars": 0,
    "total_forks": 0,
    "unique_languages": 0,
    "most_active_year": 0
  }
}
```

**Internal logic order:**
1. Validate username (regex: `^[a-zA-Z0-9\-]{1,39}$`)
2. Fetch user profile from `GET https://api.github.com/users/{username}`
3. Fetch all repos from `GET https://api.github.com/users/{username}/repos?per_page=100&sort=updated`
4. Fetch languages for each repo (limit to top 20 repos to stay within rate limits)
5. Fetch contribution calendar via GitHub GraphQL API
6. Calculate stats, complexity scores, language aggregation
7. Call Anthropic API with compiled data → get persona string
8. Return full JSON response

**Headers to send on all GitHub API calls:**
```python
headers = {
    "Authorization": f"token {GITHUB_TOKEN}",
    "Accept": "application/vnd.github.v3+json",
    "X-GitHub-Api-Version": "2022-11-28"
}
```

---

## 6. Vercel Deployment Configuration

### `vercel.json` (place at project root)
```json
{
  "version": 2,
  "builds": [
    {
      "src": "api/index.py",
      "use": "@vercel/python"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "api/index.py"
    }
  ]
}
```

### `requirements.txt`
```
flask==3.0.3
httpx==0.27.0
anthropic==0.28.0
python-dotenv==1.0.1
gunicorn==22.0.0
```

### `.env.example`
```
GITHUB_TOKEN=your_github_personal_access_token_here
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

### `.gitignore`
```
.env
__pycache__/
*.pyc
venv/
.vercel/
```

### Deployment Steps (document these in README.md)
1. Push project to GitHub
2. Go to [vercel.com](https://vercel.com) → Import repository
3. Set environment variables: `GITHUB_TOKEN` and `ANTHROPIC_API_KEY`
4. Deploy — Vercel auto-detects `vercel.json` and builds

---

## 7. UI / Visual Design Direction

> **Aesthetic:** Dark terminal/hacker aesthetic with neon accents. Think: VS Code dark theme meets a Bloomberg terminal. Professional, data-dense, impressive.

### Color Palette (CSS Variables)
```css
:root {
  --bg-primary: #0d1117;        /* Near-black background */
  --bg-secondary: #161b22;      /* Card backgrounds */
  --bg-tertiary: #21262d;       /* Input, hover states */
  --accent-primary: #58a6ff;    /* Blue — primary interactive */
  --accent-green: #3fb950;      /* Green — success, activity */
  --accent-orange: #d29922;     /* Orange — warnings, scores */
  --accent-purple: #bc8cff;     /* Purple — AI persona section */
  --text-primary: #e6edf3;      /* Main text */
  --text-secondary: #8b949e;    /* Muted text */
  --border-color: #30363d;      /* Subtle borders */
  --glow-blue: rgba(88,166,255,0.15);
}
```

### Typography
```css
/* Import from Google Fonts */
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:ital,wght@0,400;0,500;1,400&display=swap');

body { font-family: 'DM Mono', monospace; }
h1, h2, h3 { font-family: 'Syne', sans-serif; }
```

### Animations Required
- **Page load:** Staggered fade-in for hero elements (0ms, 100ms, 200ms delays)
- **Results entrance:** Each section slides up with opacity fade as data loads
- **Stat counters:** Numbers count up from 0 over 1.2 seconds (easeOutQuart)
- **Chart:** Chart.js built-in animation on render
- **Persona typewriter:** Characters appear one by one at 30ms intervals
- **Hover states:** Cards lift with `transform: translateY(-2px)` + glow effect
- **Loading pulse:** Skeleton shimmer animation on placeholder cards

### Layout Rules
- Max content width: `1100px`, centered
- Mobile-first responsive — must work on 375px+ screens
- Stats bar: 4 columns on desktop, 2×2 on mobile, 1 column on very small screens
- Repo cards: 3-column grid on desktop, 2 on tablet, 1 on mobile
- No horizontal scroll at any breakpoint

---

## 8. GitHub Language Color Map

Hardcode these in `charts.js` for the donut chart:
```javascript
const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  TypeScript: "#2b7489",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  PHP: "#4F5D95",
  Ruby: "#701516",
  Go: "#00ADD8",
  Rust: "#dea584",
  Swift: "#ffac45",
  Kotlin: "#A97BFF",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Dart: "#00B4AB",
  Scala: "#c22d40",
  R: "#198CE7",
  Vue: "#2c3e50",
};
```

---

## 9. Accessibility Requirements
- All interactive elements must be keyboard navigable
- `aria-label` on icon-only buttons
- Color contrast ratio minimum 4.5:1 for body text
- Chart must have a text-based fallback (the legend counts as fallback)
- Loading state must announce to screen readers (`aria-live="polite"`)
- Input field must have a visible `<label>` (can be visually hidden with `.sr-only`)

---

## 10. README.md Contents

The README should include:
1. Screenshot/GIF of the app (placeholder note: *"Add screenshot here"*)
2. Features list (bullet points)
3. Tech stack badges (use shields.io)
4. Local development setup (clone → create venv → pip install → set .env → flask run)
5. Deployment instructions (Vercel steps from Section 6)
6. Environment variables table
7. API rate limits note (GitHub: 5000 req/hr authenticated, Anthropic: per plan)
8. License (MIT)

---

## 11. Quality Bar — Non-Negotiables

Claude Code must NOT ship any of the following:
- `console.log` statements left in production JS
- Hardcoded API keys anywhere in source files
- Unhandled promise rejections in JavaScript
- Flask routes without try/except error handling
- CSS that breaks on mobile (test all breakpoints)
- A persona section that shows an empty box on API failure (show fallback text)
- Missing `alt` text on the avatar image

---

## 12. Claude Code — Step-by-Step Build Order

Follow this exact order to build the project:

1. Create the full folder structure (all files, empty)
2. Write `vercel.json` and `requirements.txt`
3. Write `api/index.py` — Flask app with all routes and GitHub API logic (no AI yet)
4. Write `.env.example` and `.gitignore`
5. Write `templates/index.html` — full semantic HTML, all sections present
6. Write `static/css/style.css` — complete styles including all animations
7. Write `static/js/charts.js` — Chart.js donut chart renderer
8. Write `static/js/animations.js` — counter animation, typewriter, entrance animations
9. Write `static/js/main.js` — fetch logic, DOM updates, error handling
10. Add Anthropic Claude API integration to `api/index.py`
11. Add contribution heatmap (GraphQL fetch + CSS Grid render)
12. Write `README.md`
13. Final check: test all error states, verify mobile layout, confirm Vercel structure

---

*End of specification. Build the entire application based on this document.*
