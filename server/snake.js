import {
  BASE_SPEED,
  BOOST_DRAIN,
  BOOST_MIN_MASS,
  BOOST_SPEED,
  BOOST_TURN_RATE,
  START_MASS,
  TURN_RATE,
  WORLD_RADIUS,
} from './config.js';

const TAU = Math.PI * 2;

function shortestAngle(delta) {
  let d = delta;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function hueFromHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return Math.floor(Math.random() * 360);
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return Math.round(((h * 60) + 360) % 360);
}

export class Snake {
  constructor({ id, name, color, x, y, angle }) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.hue = hueFromHex(color);
    this.mass = START_MASS;
    this.kills = 0;
    this.alive = true;
    this.boosting = false;
    this.wantBoost = false;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.targetAngle = angle;
    this.path = [{ x, y }];
    this.points = [{ x, y }];
    this.dropTimer = 0;
  }

  get radius() {
    return 9 + 2.7 * Math.sqrt(this.mass / 10);
  }

  get count() {
    return Math.max(24, Math.min(190, Math.round(24 + this.mass * 0.3)));
  }

  get spacing() {
    return this.radius * 0.46;
  }

  get score() {
    return Math.floor(this.mass);
  }

  setInput(angle, boost) {
    if (Number.isFinite(angle)) this.targetAngle = angle;
    this.wantBoost = Boolean(boost);
  }

  update(dt, game) {
    if (!this.alive) return;

    const boosting = this.wantBoost && this.mass > BOOST_MIN_MASS;
    this.boosting = boosting;

    if (boosting) {
      this.mass = Math.max(BOOST_MIN_MASS, this.mass - BOOST_DRAIN * dt);
      this.dropTimer += dt;
      if (this.dropTimer >= 0.16) {
        this.dropTimer = 0;
        const tail = this.points[this.points.length - 1] || this;
        game.spawnFood(tail.x + (Math.random() - 0.5) * 10, tail.y + (Math.random() - 0.5) * 10, 2, this.hue);
      }
    }

    const turnRate = boosting ? BOOST_TURN_RATE : TURN_RATE;
    const delta = shortestAngle(this.targetAngle - this.angle);
    const maxStep = turnRate * dt;
    this.angle += Math.max(-maxStep, Math.min(maxStep, delta));

    const speed = boosting ? BOOST_SPEED : BASE_SPEED;
    const nx = this.x + Math.cos(this.angle) * speed * dt;
    const ny = this.y + Math.sin(this.angle) * speed * dt;
    this.x = nx;
    this.y = ny;

    if (Math.hypot(nx, ny) > WORLD_RADIUS - this.radius * 0.4) {
      game.kill(this, null, 'wall');
      return;
    }

    this.path.unshift({ x: nx, y: ny });
    this.trimPath();
    this.buildBody();
  }

  trimPath() {
    const needed = this.count * this.spacing * 1.25 + 60;
    let total = 0;
    for (let i = 1; i < this.path.length; i += 1) {
      total += Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].y - this.path[i - 1].y);
      if (total > needed) {
        this.path.length = i + 1;
        return;
      }
    }
  }

  buildBody() {
    const points = [{ x: this.x, y: this.y }];
    const spacing = this.spacing;
    let wanted = spacing;
    let travelled = 0;

    for (let i = 1; i < this.path.length && points.length < this.count; i += 1) {
      const a = this.path[i - 1];
      const b = this.path[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (seg < 1e-6) continue;
      while (travelled + seg >= wanted && points.length < this.count) {
        const t = (wanted - travelled) / seg;
        points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        wanted += spacing;
      }
      travelled += seg;
    }

    this.points = points;
  }

  toNet() {
    const stride = this.points.length > 90 ? 2 : 1;
    const flat = [];
    for (let i = 0; i < this.points.length; i += stride) {
      flat.push(Math.round(this.points[i].x), Math.round(this.points[i].y));
    }
    return {
      i: this.id,
      n: this.name,
      c: this.color,
      m: Math.round(this.mass),
      b: this.boosting ? 1 : 0,
      a: Number(this.angle.toFixed(2)),
      p: flat,
    };
  }
}
