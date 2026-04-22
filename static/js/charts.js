export const LANGUAGE_COLORS = {
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  TypeScript: '#2b7489',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  'C#': '#178600',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Go: '#00ADD8',
  Rust: '#dea584',
  Swift: '#ffac45',
  Kotlin: '#A97BFF',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  Dart: '#00B4AB',
  Scala: '#c22d40',
  R: '#198CE7',
  Vue: '#2c3e50',
};

const FALLBACK_PALETTE = [
  '#58a6ff', '#bc8cff', '#3fb950', '#d29922', '#f85149',
  '#79b8ff', '#a371f7', '#56d364', '#e3b341', '#ff7b72',
];

let chartInstance = null;

export function colorFor(language, index) {
  return LANGUAGE_COLORS[language] || FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function aggregateLanguages(languages, topN = 6) {
  const entries = Object.entries(languages).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return [];

  const top = entries.slice(0, topN);
  const rest = entries.slice(topN);
  const otherTotal = rest.reduce((sum, [, bytes]) => sum + bytes, 0);

  if (otherTotal > 0) {
    top.push(['Other', otherTotal]);
  }
  return top;
}

export function renderLanguageChart(canvasEl, languages) {
  if (!window.Chart) {
    console.warn('Chart.js not loaded');
    return [];
  }

  const aggregated = aggregateLanguages(languages);
  if (aggregated.length === 0) return [];

  const labels = aggregated.map(([name]) => name);
  const data = aggregated.map(([, bytes]) => bytes);
  const colors = aggregated.map(([name], i) =>
    name === 'Other' ? '#6e7681' : colorFor(name, i)
  );
  const total = data.reduce((sum, n) => sum + n, 0);

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  chartInstance = new window.Chart(canvasEl, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: '#0d1117',
        borderWidth: 2,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      animation: { duration: 900, easing: 'easeOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#161b22',
          titleColor: '#e6edf3',
          bodyColor: '#8b949e',
          borderColor: '#30363d',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => {
              const pct = ((ctx.parsed / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${pct}%`;
            },
          },
        },
      },
    },
  });

  return aggregated.map(([name, bytes], i) => ({
    name,
    bytes,
    color: name === 'Other' ? '#6e7681' : colorFor(name, i),
    percentage: (bytes / total) * 100,
  }));
}
