import { Input } from './input.js';
import { Net } from './net.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { World } from './world.js';

const canvas = document.getElementById('arena');
const net = new Net();
const world = new World();
const input = new Input();
const renderer = new Renderer(canvas);

let playing = false;

const ui = new UI({
  onPlay: () => join(),
  onAgain: () => join(),
});

function join() {
  if (!net.open) {
    ui.setStatus('Connecting to the arena…');
    return;
  }
  const { name, color } = ui.selection();
  ui.setStatus('');
  net.send({ t: 'join', name, color });
}

net.on('open', () => ui.setStatus(''));
net.on('close', () => {
  playing = false;
  ui.showJoin('Connection lost — reconnecting…');
});
net.on('joined', () => {
  playing = true;
  ui.enterGame();
});
net.on('state', (msg) => {
  world.apply(msg);
  ui.update(world);
});
net.on('death', (msg) => {
  playing = false;
  ui.showDeath(msg);
});

setInterval(() => {
  if (playing) net.send({ t: 'input', a: input.angle, b: input.boost ? 1 : 0 });
}, 50);

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.06, (now - previous) / 1000);
  previous = now;
  world.smooth(dt);
  renderer.draw(world, dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for debugging the running arena from the browser console.
window.__slide = { world, input, net, renderer, isPlaying: () => playing };
