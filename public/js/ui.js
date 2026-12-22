const STORAGE_KEY = 'slide.prefs';
const TAU = Math.PI * 2;

export const COLORS = [
  '#ff3b6b',
  '#ff8a3d',
  '#ffd93d',
  '#8bff5a',
  '#2fe6a8',
  '#38d0ff',
  '#5b8cff',
  '#a86bff',
  '#ff5ad1',
  '#ff7a9c',
  '#c0f0ff',
  '#9dff3d',
];

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export class UI {
  constructor({ onPlay, onAgain }) {
    this.onPlay = onPlay;
    this.onAgain = onAgain;
    this.joinEl = document.getElementById('join');
    this.deathEl = document.getElementById('death');
    this.hudEl = document.getElementById('hud');
    this.nameInput = document.getElementById('name-input');
    this.swatchesEl = document.getElementById('swatches');
    this.playBtn = document.getElementById('play-btn');
    this.againBtn = document.getElementById('again-btn');
    this.statusEl = document.getElementById('join-status');
    this.scoreEl = document.getElementById('score');
    this.lengthEl = document.getElementById('length');
    this.rankEl = document.getElementById('rank');
    this.leadersEl = document.getElementById('leaders');
    this.onlineEl = document.getElementById('online');
    this.hintEl = document.getElementById('hint');
    this.miniEl = document.getElementById('minimap');
    this.miniCtx = this.miniEl.getContext('2d');

    const prefs = loadPrefs();
    this.nameInput.value = prefs.name || '';
    this.color = COLORS.includes(prefs.color) ? prefs.color : COLORS[5];

    this.buildSwatches();
    this.playBtn.addEventListener('click', () => this.onPlay());
    this.againBtn.addEventListener('click', () => this.onAgain());
    this.nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.onPlay();
    });
    this.lastHudPaint = 0;
  }

  buildSwatches() {
    this.swatchesEl.textContent = '';
    for (const color of COLORS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'swatch';
      button.style.background = color;
      button.style.color = color;
      button.setAttribute('aria-label', `Colour ${color}`);
      button.setAttribute('aria-pressed', String(color === this.color));
      button.addEventListener('click', () => {
        this.color = color;
        for (const other of this.swatchesEl.children) {
          other.setAttribute('aria-pressed', String(other === button));
        }
      });
      this.swatchesEl.appendChild(button);
    }
  }

  selection() {
    const name = this.nameInput.value.trim().slice(0, 16) || 'Anonymous';
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, color: this.color }));
    } catch {
      /* storage can be unavailable; the name still works for this session */
    }
    return { name, color: this.color };
  }

  setStatus(text) {
    this.statusEl.textContent = text;
  }

  enterGame() {
    this.joinEl.classList.add('is-hidden');
    this.deathEl.classList.add('is-hidden');
    this.hudEl.classList.remove('is-hidden');
    this.playBtn.disabled = false;
    this.hintEl.classList.remove('is-faded');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hintEl.classList.add('is-faded'), 7000);
  }

  showJoin(message = '') {
    this.joinEl.classList.remove('is-hidden');
    this.hudEl.classList.add('is-hidden');
    this.setStatus(message);
    this.playBtn.disabled = false;
  }

  showDeath(msg) {
    const line = msg.killer ? `Caught by ${msg.killer}` : 'You hit the edge of the arena';
    document.getElementById('death-line').textContent = line;
    document.getElementById('death-stats').textContent = `Score ${msg.score} · Rank #${msg.rank}`;
    this.deathEl.classList.remove('is-hidden');
    this.againBtn.disabled = false;
  }

  update(world, now = performance.now()) {
    if (!world.you) return;
    if (now - this.lastHudPaint < 220) return;
    this.lastHudPaint = now;

    this.scoreEl.textContent = String(world.you.score);
    const mine = world.mySnake();
    this.lengthEl.textContent = String(mine ? mine.render.length : 0);
    this.rankEl.textContent = `#${world.you.rank}`;

    const you = world.you;
    this.leadersEl.textContent = '';
    world.leaders.forEach(([name, score], index) => {
      const row = document.createElement('li');
      if (index === 0) row.classList.add('is-first');
      const label = document.createElement('span');
      label.textContent = `${index + 1}. ${name}`;
      const value = document.createElement('span');
      value.textContent = String(score);
      row.append(label, value);
      this.leadersEl.appendChild(row);
    });

    if (!world.leaders.some(([name]) => name === you.name)) {
      const row = document.createElement('li');
      row.classList.add('is-you');
      const label = document.createElement('span');
      label.textContent = `${you.rank}. ${you.name}`;
      const value = document.createElement('span');
      value.textContent = String(you.score);
      row.append(label, value);
      this.leadersEl.appendChild(row);
    } else {
      const index = world.leaders.findIndex(([name]) => name === you.name);
      const row = this.leadersEl.children[index];
      if (row) row.classList.add('is-you');
    }

    this.onlineEl.textContent = `${world.online} snake${world.online === 1 ? '' : 's'} online`;
    this.drawMinimap(world);
  }

  drawMinimap(world) {
    const ctx = this.miniCtx;
    const size = this.miniEl.width;
    const center = size / 2;
    const radius = center - 3;

    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, TAU);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 165, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const scale = radius / world.radius;
    for (const entry of world.snakes.values()) {
      const head = entry.render[0];
      if (!head) continue;
      const isYou = world.you && entry.info.i === world.you.id;
      ctx.beginPath();
      ctx.arc(center + head.x * scale, center + head.y * scale, isYou ? 3.4 : 2.2, 0, TAU);
      ctx.fillStyle = isYou ? '#ffffff' : entry.info.c;
      ctx.fill();
    }
  }
}
