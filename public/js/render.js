const TAU = Math.PI * 2;
const FOOD_SPRITES = 24;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function parseHex(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return [255, 255, 255];
  const int = parseInt(match[1], 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function shade(hex, amount) {
  const [r, g, b] = parseHex(hex);
  const mix = amount >= 0 ? (c) => c + (255 - c) * amount : (c) => c * (1 + amount);
  return `rgb(${Math.round(mix(r))}, ${Math.round(mix(g))}, ${Math.round(mix(b))})`;
}

function alpha(hex, a) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function makeFoodSprite(hue) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `hsla(${hue}, 100%, 96%, 1)`);
  gradient.addColorStop(0.22, `hsla(${hue}, 100%, 76%, 0.95)`);
  gradient.addColorStop(0.48, `hsla(${hue}, 100%, 60%, 0.4)`);
  gradient.addColorStop(1, `hsla(${hue}, 100%, 55%, 0)`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, TAU);
  ctx.fill();
  return canvas;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.camReady = false;
    this.foodSprites = Array.from({ length: FOOD_SPRITES }, (_, i) =>
      makeFoodSprite(Math.round((i * 360) / FOOD_SPRITES)),
    );
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
  }

  zoomFor(world) {
    const mass = world.you ? world.you.mass : 12;
    const base = clamp(Math.min(this.w, this.h) / 780, 0.62, 1.35);
    const massZoom = 1 - 0.062 * Math.log2(Math.max(1, mass / 12));
    return clamp(base * massZoom, 0.34, 1.6);
  }

  draw(world, dt, time) {
    const ctx = this.ctx;
    const zoomTarget = this.zoomFor(world);
    this.cam.zoom += (zoomTarget - this.cam.zoom) * (1 - Math.exp(-dt * 3));

    const head = world.lastHead || { x: 0, y: 0 };
    if (!this.camReady) {
      this.cam.x = head.x;
      this.cam.y = head.y;
      this.cam.zoom = zoomTarget;
      this.camReady = true;
    }
    const follow = 1 - Math.exp(-dt * 9);
    this.cam.x += (head.x - this.cam.x) * follow;
    this.cam.y += (head.y - this.cam.y) * follow;

    const zoom = this.cam.zoom;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.save();
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    this.drawArenaFloor(ctx, world.radius);
    this.drawGrid(ctx, zoom);
    this.drawBoundary(ctx, world.radius);
    this.drawFood(ctx, world, time);
    this.drawSnakes(ctx, world, zoom, time);

    ctx.restore();
    this.drawVignette(ctx);
  }

  drawArenaFloor(ctx, radius) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, 'rgba(28, 52, 96, 0.5)');
    glow.addColorStop(0.7, 'rgba(16, 28, 56, 0.32)');
    glow.addColorStop(1, 'rgba(8, 12, 26, 0.1)');
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fillStyle = glow;
    ctx.fill();
  }

  drawGrid(ctx, zoom) {
    const step = 110;
    const halfW = this.w / 2 / zoom;
    const halfH = this.h / 2 / zoom;
    const left = this.cam.x - halfW;
    const right = this.cam.x + halfW;
    const top = this.cam.y - halfH;
    const bottom = this.cam.y + halfH;

    ctx.beginPath();
    for (let x = Math.floor(left / step) * step; x <= right; x += step) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let y = Math.floor(top / step) * step; y <= bottom; y += step) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = 'rgba(96, 138, 214, 0.075)';
    ctx.lineWidth = 1 / zoom;
    ctx.stroke();
  }

  drawBoundary(ctx, radius) {
    const zoom = this.cam.zoom;
    const halfW = this.w / 2 / zoom;
    const halfH = this.h / 2 / zoom;

    ctx.beginPath();
    ctx.rect(this.cam.x - halfW, this.cam.y - halfH, halfW * 2, halfH * 2);
    ctx.arc(0, 0, radius, 0, TAU, true);
    ctx.fillStyle = 'rgba(2, 4, 10, 0.9)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 92, 138, 0.85)';
    ctx.lineWidth = 7;
    ctx.shadowColor = 'rgba(255, 64, 122, 0.9)';
    ctx.shadowBlur = 32;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawFood(ctx, world, time) {
    const sprites = this.foodSprites;
    for (const item of world.food) {
      const [x, y, r, hue] = item;
      const index = clamp(Math.round((hue / 360) * (FOOD_SPRITES - 1)), 0, FOOD_SPRITES - 1);
      const pulse = 1 + 0.14 * Math.sin(time * 3 + x * 0.012 + y * 0.014);
      const size = r * 3.2 * pulse;
      ctx.drawImage(sprites[index], x - size / 2, y - size / 2, size, size);
    }
  }

  drawSnakes(ctx, world, zoom, time) {
    const entries = [...world.snakes.values()].filter((entry) => entry.info && entry.render.length > 1);
    entries.sort((a, b) => a.info.m - b.info.m);
    for (const entry of entries) {
      this.drawSnake(ctx, entry, zoom, time);
    }
  }

  tracePath(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      ctx.lineTo(points[1].x, points[1].y);
      return;
    }
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  drawSnake(ctx, entry, zoom, time) {
    const points = entry.render;
    const info = entry.info;
    const radius = 9 + 2.7 * Math.sqrt(info.m / 10);
    const boosting = info.b === 1;
    const color = info.c;
    const wobble = boosting ? 1 + 0.05 * Math.sin(time * 18) : 1;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.tracePath(ctx, points);
    ctx.strokeStyle = alpha(color, boosting ? 0.32 : 0.16);
    ctx.lineWidth = radius * 2 + (boosting ? 28 : 16) * wobble;
    ctx.stroke();

    this.tracePath(ctx, points);
    ctx.strokeStyle = shade(color, -0.62);
    ctx.lineWidth = radius * 2 + 3;
    ctx.stroke();

    this.tracePath(ctx, points);
    ctx.strokeStyle = color;
    ctx.lineWidth = radius * 2;
    ctx.stroke();

    this.tracePath(ctx, points);
    ctx.strokeStyle = alpha(shade(color, 0.6), 0.8);
    ctx.lineWidth = radius * 0.68;
    ctx.stroke();

    const head = points[0];
    const angle = info.a || 0;

    ctx.beginPath();
    ctx.arc(head.x, head.y, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = shade(color, -0.45);
    ctx.stroke();

    const perpX = Math.cos(angle + Math.PI / 2);
    const perpY = Math.sin(angle + Math.PI / 2);
    const eyeX = head.x + Math.cos(angle) * radius * 0.3;
    const eyeY = head.y + Math.sin(angle) * radius * 0.3;
    for (const side of [-1, 1]) {
      const cx = eyeX + perpX * radius * 0.44 * side;
      const cy = eyeY + perpY * radius * 0.44 * side;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.29, 0, TAU);
      ctx.fillStyle = '#f7fbff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * radius * 0.1, cy + Math.sin(angle) * radius * 0.1, radius * 0.15, 0, TAU);
      ctx.fillStyle = '#08101d';
      ctx.fill();
    }

    const fontSize = 13 / zoom;
    ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelY = head.y - radius - fontSize * 1.05;
    ctx.fillStyle = 'rgba(3, 6, 14, 0.62)';
    ctx.fillText(info.n, head.x + 1, labelY + 1);
    ctx.fillStyle = 'rgba(238, 247, 255, 0.94)';
    ctx.fillText(info.n, head.x, labelY);
  }

  drawVignette(ctx) {
    const cx = this.w / 2;
    const cy = this.h / 2;
    const gradient = ctx.createRadialGradient(cx, cy, Math.min(this.w, this.h) * 0.34, cx, cy, Math.max(this.w, this.h) * 0.78);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.w, this.h);
  }
}
