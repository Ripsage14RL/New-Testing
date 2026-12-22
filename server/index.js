import http from 'node:http';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

import { DEFAULT_NAME, MAX_NAME, TICK_MS } from './config.js';
import { Game } from './game.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(here, '..', 'public');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const game = new Game();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');

  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, players: game.snakes.size, tick: game.tick }));
    return;
  }

  const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  let filePath = path.join(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = path.join(filePath, 'index.html');
  } catch {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }

  const type = MIME[path.extname(filePath)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  createReadStream(filePath)
    .on('error', () => res.end())
    .pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });
const players = new Map(); // socket -> { snakeId }
const owners = new Map(); // snakeId -> socket

function send(socket, payload) {
  if (socket.readyState === 1) socket.send(JSON.stringify(payload));
}

function cleanName(value) {
  const name = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_NAME);
  return name || DEFAULT_NAME;
}

function cleanColor(value) {
  return /^#[0-9a-f]{6}$/i.test(String(value ?? '')) ? String(value).toLowerCase() : '#38d0ff';
}

function dropSnake(socket) {
  const player = players.get(socket);
  if (!player || player.snakeId == null) return;
  game.removeSnake(player.snakeId);
  owners.delete(player.snakeId);
  player.snakeId = null;
}

wss.on('connection', (socket) => {
  players.set(socket, { snakeId: null });

  socket.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.t === 'join') {
      dropSnake(socket);
      const snake = game.addPlayer({ name: cleanName(msg.name), color: cleanColor(msg.color) });
      players.get(socket).snakeId = snake.id;
      owners.set(snake.id, socket);
      send(socket, { t: 'joined', id: snake.id, name: snake.name, color: snake.color });
      return;
    }

    if (msg.t === 'input') {
      const player = players.get(socket);
      const snake = player && game.snakes.get(player.snakeId);
      if (snake) snake.setInput(Number(msg.a), msg.b);
    }
  });

  socket.on('close', () => {
    dropSnake(socket);
    players.delete(socket);
  });

  socket.on('error', () => {});
});

setInterval(() => {
  game.update(TICK_MS / 1000);

  for (const event of game.drainEvents()) {
    const socket = owners.get(event.snakeId);
    owners.delete(event.snakeId);
    if (!socket) continue;
    const player = players.get(socket);
    if (player) player.snakeId = null;
    send(socket, {
      t: 'death',
      score: event.score,
      rank: event.rank,
      killer: event.killer,
      reason: event.reason,
    });
  }

  for (const [socket, player] of players) {
    if (socket.readyState !== 1) continue;
    const snake = player.snakeId == null ? null : game.snakes.get(player.snakeId);
    if (!snake) continue;
    send(socket, game.snapshotFor(snake));
  }
}, TICK_MS);

server.listen(PORT, HOST, () => {
  console.log(`Slide listening on http://${HOST}:${PORT}`);
});
