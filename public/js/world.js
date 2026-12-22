// Client-side view of the arena: keeps the last snapshot from the server and
// smooths snake bodies between ticks so movement reads as continuous.
export class World {
  constructor() {
    this.radius = 2800;
    this.you = null;
    this.snakes = new Map();
    this.food = [];
    this.leaders = [];
    this.online = 0;
    this.lastHead = { x: 0, y: 0 };
  }

  apply(msg) {
    if (msg.world) this.radius = msg.world;
    this.you = msg.you || null;
    this.food = msg.food || [];
    this.leaders = msg.leaders || [];
    this.online = msg.online || 0;

    const seen = new Set();
    for (const raw of msg.snakes || []) {
      seen.add(raw.i);
      const target = [];
      for (let i = 0; i + 1 < raw.p.length; i += 2) target.push({ x: raw.p[i], y: raw.p[i + 1] });

      let entry = this.snakes.get(raw.i);
      if (!entry) {
        entry = { render: target.map((p) => ({ x: p.x, y: p.y })) };
        this.snakes.set(raw.i, entry);
      }
      if (entry.render.length !== target.length) {
        entry.render = target.map((p) => ({ x: p.x, y: p.y }));
      }
      entry.info = raw;
      entry.target = target;
    }

    for (const id of [...this.snakes.keys()]) {
      if (!seen.has(id)) this.snakes.delete(id);
    }

    const mine = this.you ? this.snakes.get(this.you.id) : null;
    if (mine && mine.render.length) this.lastHead = { ...mine.render[0] };
    else if (this.you) this.lastHead = { x: this.you.x, y: this.you.y };
  }

  smooth(dt) {
    const k = 1 - Math.exp(-dt * 16);
    for (const entry of this.snakes.values()) {
      const target = entry.target;
      const render = entry.render;
      if (!target || render.length !== target.length) continue;
      for (let i = 0; i < target.length; i += 1) {
        render[i].x += (target[i].x - render[i].x) * k;
        render[i].y += (target[i].y - render[i].y) * k;
      }
    }
  }

  mySnake() {
    return this.you ? this.snakes.get(this.you.id) : null;
  }
}
