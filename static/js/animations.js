const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

export function animateCounter(el, target, duration = 1200) {
  if (!el) return;
  const start = performance.now();
  const from = 0;

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const value = Math.round(from + (target - from) * easeOutQuart(progress));
    el.textContent = value.toLocaleString();
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

export function typewriter(el, text, speed = 30) {
  if (!el) return Promise.resolve();
  el.textContent = '';

  const cursor = document.createElement('span');
  cursor.className = 'persona-cursor';
  cursor.textContent = ' ';
  el.appendChild(cursor);

  return new Promise((resolve) => {
    let i = 0;
    function step() {
      if (i < text.length) {
        cursor.insertAdjacentText('beforebegin', text[i]);
        i += 1;
        setTimeout(step, speed);
      } else {
        cursor.remove();
        resolve();
      }
    }
    step();
  });
}

const LOADING_MESSAGES = [
  'Fetching repositories…',
  'Crunching contribution data…',
  'Aggregating languages…',
  'Generating developer persona…',
];

export function rotateLoadingMessages(el, intervalMs = 1800) {
  if (!el) return () => {};
  let i = 0;
  el.textContent = LOADING_MESSAGES[0];
  const id = setInterval(() => {
    i = (i + 1) % LOADING_MESSAGES.length;
    el.textContent = LOADING_MESSAGES[i];
  }, intervalMs);
  return () => clearInterval(id);
}

export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 400);
}
