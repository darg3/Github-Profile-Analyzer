import { renderLanguageChart, colorFor } from './charts.js';
import {
  animateCounter,
  typewriter,
  rotateLoadingMessages,
  shake,
} from './animations.js';

const form = document.getElementById('search-form');
const usernameInput = document.getElementById('username-input');
const analyzeBtn = document.getElementById('analyze-btn');
const formError = document.getElementById('form-error');

const loadingEl = document.getElementById('loading');
const loadingStatus = document.getElementById('loading-status');
const errorEl = document.getElementById('error');
const errorMessageEl = document.getElementById('error-message');
const resultsEl = document.getElementById('results');

const ERROR_MESSAGES = {
  empty_username: 'Please enter a GitHub username.',
  invalid_username: 'That username has invalid characters.',
  user_not_found: 'No developer found with that username.',
  rate_limited: 'GitHub rate limit reached. Try again in a few minutes.',
  unauthorized: 'GitHub credentials are misconfigured on the server.',
  github_unavailable: 'GitHub is unreachable right now. Try again shortly.',
  server_error: 'Something broke on our end. Try again.',
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = usernameInput.value.trim();

  formError.hidden = true;
  formError.textContent = '';

  if (!username) {
    shake(form);
    return;
  }

  if (!/^[a-zA-Z0-9-]{1,39}$/.test(username)) {
    formError.textContent = 'Invalid characters. Use letters, digits, and hyphens only.';
    formError.hidden = false;
    shake(form);
    return;
  }

  await runAnalysis(username);
});

async function runAnalysis(username) {
  resultsEl.hidden = true;
  errorEl.hidden = true;
  loadingEl.hidden = false;
  loadingEl.setAttribute('aria-busy', 'true');
  analyzeBtn.disabled = true;

  const stopRotation = rotateLoadingMessages(loadingStatus);

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });

    if (!res.ok) {
      let payload = {};
      try { payload = await res.json(); } catch { /* ignore */ }
      const code = payload.error || 'server_error';
      throw new Error(code);
    }

    const data = await res.json();
    renderResults(data);
  } catch (err) {
    const code = err.message in ERROR_MESSAGES ? err.message : null;
    if (code) {
      showError(ERROR_MESSAGES[code]);
    } else if (err.name === 'TypeError') {
      showError('Connection issue. Check your internet and try again.');
    } else {
      showError(ERROR_MESSAGES.server_error);
    }
  } finally {
    stopRotation();
    loadingEl.hidden = true;
    loadingEl.setAttribute('aria-busy', 'false');
    analyzeBtn.disabled = false;
  }
}

function showError(msg) {
  errorMessageEl.textContent = msg;
  errorEl.hidden = false;
}

function renderResults(data) {
  errorEl.hidden = true;

  renderProfile(data.profile);
  renderStats(data.stats);
  renderRepos(data.top_repos);
  renderLanguageBreakdown(data.languages);
  renderHeatmap(data.contributions);
  renderPersona(data.persona);

  resultsEl.hidden = false;
  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    return null;
  } catch {
    return null;
  }
}

function renderProfile(profile) {
  const card = document.getElementById('profile-card');
  const created = profile.created_at ? new Date(profile.created_at).getFullYear() : null;
  const blogUrl = safeUrl(profile.blog) || (profile.blog ? safeUrl(`https://${profile.blog}`) : null);
  const ghUrl = safeUrl(profile.html_url);
  const avatarUrl = safeUrl(profile.avatar_url);

  const metaParts = [];
  if (profile.location) metaParts.push(`<span>📍 ${escapeHtml(profile.location)}</span>`);
  if (profile.company) metaParts.push(`<span>🏢 ${escapeHtml(profile.company)}</span>`);
  if (blogUrl) {
    metaParts.push(
      `<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener">🔗 ${escapeHtml(profile.blog)}</a>`
    );
  }
  if (created) metaParts.push(`<span>📅 Coding since ${created}</span>`);
  metaParts.push(`<span>📦 ${profile.public_repos ?? 0} repos</span>`);
  metaParts.push(`<span>👥 ${profile.followers ?? 0} followers · ${profile.following ?? 0} following</span>`);

  card.innerHTML = `
    ${avatarUrl ? `<img class="profile-avatar" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(profile.login || 'avatar')} avatar" loading="lazy">` : ''}
    <div class="profile-info">
      <h2 class="profile-name">${escapeHtml(profile.name || profile.login)}</h2>
      <p class="profile-handle">@${escapeHtml(profile.login)}</p>
      ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
      <div class="profile-meta">${metaParts.join('')}</div>
    </div>
    ${ghUrl ? `<a class="profile-link" href="${escapeHtml(ghUrl)}" target="_blank" rel="noopener">View on GitHub ↗</a>` : ''}
  `;
}

function renderStats(stats) {
  const bar = document.getElementById('stats-bar');
  const items = [
    { label: 'Total Stars', value: stats.total_stars },
    { label: 'Total Forks', value: stats.total_forks },
    { label: 'Languages Used', value: stats.unique_languages },
    { label: 'Most Active Year', value: stats.most_active_year },
  ];

  bar.innerHTML = items
    .map(
      (s) => `
      <div class="stat-card">
        <p class="stat-value" data-target="${s.value}">0</p>
        <p class="stat-label">${escapeHtml(s.label)}</p>
      </div>`
    )
    .join('');

  setTimeout(() => {
    bar.querySelectorAll('.stat-value').forEach((el) => {
      const target = parseInt(el.dataset.target, 10) || 0;
      if (target >= 1900 && target <= 2100) {
        el.textContent = String(target);
      } else {
        animateCounter(el, target);
      }
    });
  }, 200);
}

function relativeTime(isoString) {
  if (!isoString) return '';
  const then = new Date(isoString).getTime();
  const diffSec = Math.floor((Date.now() - then) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 2592000) return `${Math.floor(diffSec / 86400)}d ago`;
  if (diffSec < 31536000) return `${Math.floor(diffSec / 2592000)}mo ago`;
  return `${Math.floor(diffSec / 31536000)}y ago`;
}

function renderRepos(repos) {
  const grid = document.getElementById('repos-grid');
  if (!repos || repos.length === 0) {
    grid.innerHTML = '<p class="card-sub">No repositories found.</p>';
    return;
  }

  grid.innerHTML = repos
    .map((r) => {
      const url = safeUrl(r.html_url);
      const langDot = r.language
        ? `<span class="lang"><span class="lang-dot" style="background:${colorFor(r.language, 0)}"></span>${escapeHtml(r.language)}</span>`
        : '';
      const topics = (r.topics || [])
        .slice(0, 4)
        .map((t) => `<span class="repo-topic">${escapeHtml(t)}</span>`)
        .join('');
      return `
        <article class="repo-card">
          <h3 class="repo-name">${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(r.name)}</a>` : escapeHtml(r.name)}</h3>
          <p class="repo-desc">${escapeHtml(r.description) || '<em>No description</em>'}</p>
          <div class="repo-meta">
            ${langDot}
            <span>★ ${r.stargazers_count}</span>
            <span>⑂ ${r.forks_count}</span>
            <span class="repo-score">Score ${r.complexity_score}</span>
          </div>
          ${topics ? `<div class="repo-topics">${topics}</div>` : ''}
          ${r.updated_at ? `<p class="repo-updated">Updated ${relativeTime(r.updated_at)}</p>` : ''}
        </article>`;
    })
    .join('');
}

function renderLanguageBreakdown(languages) {
  const canvas = document.getElementById('language-chart');
  const legendEl = document.getElementById('chart-legend');

  if (!languages || Object.keys(languages).length === 0) {
    legendEl.innerHTML = '<li>No language data available.</li>';
    return;
  }

  const items = renderLanguageChart(canvas, languages);

  legendEl.innerHTML = items
    .map(
      (it) => `
      <li>
        <span class="swatch" style="background:${it.color}"></span>
        <span>${escapeHtml(it.name)}</span>
        <span class="pct">${it.percentage.toFixed(1)}%</span>
      </li>`
    )
    .join('');
}

function renderHeatmap(contributions) {
  const heatmap = document.getElementById('heatmap');
  const totalEl = document.getElementById('heatmap-total');

  if (!contributions || !contributions.weeks || contributions.weeks.length === 0) {
    heatmap.innerHTML = '<p class="heatmap-empty">Contribution data unavailable (requires GITHUB_TOKEN with read:user scope).</p>';
    totalEl.textContent = '0';
    return;
  }

  totalEl.textContent = (contributions.total || 0).toLocaleString();

  // Determine intensity buckets from this user's max
  const allCounts = contributions.weeks.flatMap((w) =>
    w.contributionDays.map((d) => d.contributionCount)
  );
  const max = Math.max(1, ...allCounts);
  const level = (count) => {
    if (count === 0) return 0;
    if (count <= max * 0.25) return 1;
    if (count <= max * 0.5) return 2;
    if (count <= max * 0.75) return 3;
    return 4;
  };

  heatmap.innerHTML = contributions.weeks
    .map((week) => {
      const days = week.contributionDays
        .map((d) => {
          const lvl = level(d.contributionCount);
          const title = `${d.date}: ${d.contributionCount} contribution${d.contributionCount === 1 ? '' : 's'}`;
          return `<div class="heatmap-day" data-level="${lvl}" title="${escapeHtml(title)}"></div>`;
        })
        .join('');
      return `<div class="heatmap-week">${days}</div>`;
    })
    .join('');
}

function renderPersona(persona) {
  const card = document.getElementById('persona-card');
  const el = document.getElementById('persona-text');
  if (!persona) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  setTimeout(() => typewriter(el, persona, 18), 600);
}

usernameInput.focus();
