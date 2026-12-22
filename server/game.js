import { FOOD_MAX, FOOD_VIEW_RADIUS, VIEW_RADIUS, WORLD_RADIUS } from './config.js';
import { Snake } from './snake.js';

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);

export class Game {
  constructor() {
    this.snakes = new Map();
    this.food = [];
    this.events = [];
    this.nextId = 1;
    this.tick = 0;
    while (this.food.length < FOOD_MAX) this.spawnRandomFood();
  }

  spawnFood(x, y, value = 1, hue = null) {
    if (this.food.length > FOOD_MAX * 1.8) return;
    let fx = x;
    let fy = y;
    const dist = Math.hypot(fx, fy);
    const limit = WORLD_RADIUS - 24;
    if (dist > limit) {
      const k = limit / dist;
      fx *= k;
      fy *= k;
    }
    this.food.push({
      x: fx,
      y: fy,
      v: value,
      r: 4.5 + Math.min(14, value * 1.1),
      hue: hue == null ? Math.floor(rand(0, 360)) : hue,
    });
  }

  spawnRandomFood() {
    const angle = rand(0, TAU);
    const dist = Math.sqrt(Math.random()) * (WORLD_RADIUS - 60);
    const big = Math.random() < 0.06;
    this.spawnFood(Math.cos(angle) * dist, Math.sin(angle) * dist, big ? rand(5, 12) : rand(0.8, 1.4));
  }

  findSpawn() {
    let best = { x: 0, y: 0, angle: rand(0, TAU) };
    let bestClearance = -1;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = rand(0, TAU);
      const dist = Math.sqrt(Math.random()) * WORLD_RADIUS * 0.85;
      const x = Math.cos(angle) * dist;
      const y = Math.sin(angle) * dist;
      let nearest = Infinity;
      for (const snake of this.snakes.values()) {
        nearest = Math.min(nearest, Math.hypot(snake.x - x, snake.y - y));
      }
      if (nearest > bestClearance) {
        bestClearance = nearest;
        best = { x, y, angle: rand(0, TAU) };
      }
      if (nearest > 900) break;
    }
    return best;
  }

  addPlayer({ name, color }) {
    const spawn = this.findSpawn();
    const snake = new Snake({ id: this.nextId, name, color, ...spawn });
    this.nextId += 1;
    this.snakes.set(snake.id, snake);
    return snake;
  }

  removeSnake(id) {
    const snake = this.snakes.get(id);
    if (!snake) return;
    snake.alive = false;
    this.snakes.delete(id);
  }

  rankOf(mass) {
    let rank = 1;
    for (const snake of this.snakes.values()) if (snake.mass > mass) rank += 1;
    return rank;
  }

  kill(snake, killer, reason) {
    if (!snake.alive) return;
    snake.alive = false;
    const rank = this.rankOf(snake.mass);
    this.snakes.delete(snake.id);

    const step = Math.max(1, Math.floor(snake.points.length / 30));
    const pellets = Math.max(1, Math.ceil(snake.points.length / step));
    const value = Math.max(1, (snake.mass * 0.7) / pellets);
    for (let i = 0; i < snake.points.length; i += step) {
      const point = snake.points[i];
      this.spawnFood(point.x + rand(-6, 6), point.y + rand(-6, 6), value, snake.hue);
    }

    if (killer) killer.kills += 1;
    this.events.push({
      type: 'death',
      snakeId: snake.id,
      name: snake.name,
      score: snake.score,
      rank,
      killer: killer ? killer.name : null,
      reason,
    });
  }

  update(dt) {
    this.tick += 1;
    for (const snake of this.snakes.values()) snake.update(dt, this);
    this.eat();
    this.collide();
    while (this.food.length < FOOD_MAX) this.spawnRandomFood();
  }

  eat() {
    for (const snake of this.snakes.values()) {
      if (!snake.alive) continue;
      const head = snake.points[0];
      const reach = snake.radius + 4;
      for (let i = this.food.length - 1; i >= 0; i -= 1) {
        const food = this.food[i];
        const dx = food.x - head.x;
        const dy = food.y - head.y;
        const hit = reach + food.r;
        if (dx * dx + dy * dy < hit * hit) {
          snake.mass += food.v;
          this.food.splice(i, 1);
        }
      }
    }
  }

  collide() {
    const snakes = [...this.snakes.values()];
    for (const snake of snakes) {
      if (!snake.alive) continue;
      const head = snake.points[0];
      for (const other of snakes) {
        if (other === snake || !other.alive) continue;
        const reach = other.count * other.spacing + other.radius * 2;
        const dx = other.x - head.x;
        const dy = other.y - head.y;
        if (dx * dx + dy * dy > reach * reach) continue;
        const hit = (snake.radius + other.radius) * 0.78;
        for (let i = 2; i < other.points.length; i += 1) {
          const point = other.points[i];
          const px = point.x - head.x;
          const py = point.y - head.y;
          if (px * px + py * py < hit * hit) {
            this.kill(snake, other, 'snake');
            break;
          }
        }
        if (!snake.alive) break;
      }
    }
  }

  leaders() {
    return [...this.snakes.values()]
      .sort((a, b) => b.mass - a.mass)
      .slice(0, 10)
      .map((snake) => [snake.name, snake.score]);
  }

  snapshotFor(snake) {
    const head = snake.points[0] || { x: snake.x, y: snake.y };
    const snakes = [];
    for (const other of this.snakes.values()) {
      if (other !== snake) {
        const reach = VIEW_RADIUS + other.count * other.spacing * 0.5;
        const dx = other.x - head.x;
        const dy = other.y - head.y;
        if (dx * dx + dy * dy > reach * reach) continue;
      }
      snakes.push(other.toNet());
    }

    const food = [];
    for (const item of this.food) {
      const dx = item.x - head.x;
      const dy = item.y - head.y;
      if (dx * dx + dy * dy > FOOD_VIEW_RADIUS * FOOD_VIEW_RADIUS) continue;
      food.push([Math.round(item.x), Math.round(item.y), Math.round(item.r * 10) / 10, item.hue]);
    }

    return {
      t: 'state',
      tick: this.tick,
      world: WORLD_RADIUS,
      you: {
        id: snake.id,
        name: snake.name,
        color: snake.color,
        mass: Math.round(snake.mass),
        score: snake.score,
        kills: snake.kills,
        rank: this.rankOf(snake.mass),
        x: Math.round(snake.x),
        y: Math.round(snake.y),
        boost: snake.boosting ? 1 : 0,
      },
      snakes,
      food,
      leaders: this.leaders(),
      online: this.snakes.size,
    };
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }
}
