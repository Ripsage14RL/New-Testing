# Slide

A real-time multiplayer snake arena: one shared circular map, glowing food that makes
you grow, a boost that burns your own mass, and death when your head touches another
snake or the arena edge.

## Play

1. Open the app, type a name and pick a colour, then press **Play**.
2. Steer by moving the pointer (drag on touch). Hold the left mouse button, `space` or
   `shift` — or the on-screen **BOOST** button — to sprint.
3. Boosting spends mass and leaves it behind you as food. Your head must never touch
   another snake's body or the edge of the arena.

Everyone who joins is in the same world at the same time, and the leaderboard ranks the
biggest snakes in it.

## Run it

```sh
docker compose -f docker-compose.base44.yml up
```

The game is served on <http://localhost:3000>; the WebSocket endpoint lives at `/ws` on
the same origin and `/health` reports the tick count and player count. Source edits
restart the server automatically (`node --watch`).

Without Docker: `npm install && npm start` (Node 20+).

## Deploy it online

The game is one Node process, so any Docker host works. The `Dockerfile` builds the
production image and the server listens on `$PORT` (set by the host).

**Render (free, permanent `https://<name>.onrender.com` URL)**

1. Push this branch and merge the pull request, so `main` has the `Dockerfile`.
2. On <https://render.com>, sign up, then **New → Blueprint** and pick this repository.
   Render reads `render.yaml` and creates the service.
3. When it finishes, the game is live at the service's `onrender.com` address.

Free instances sleep after ~15 minutes with no players and take ~30 seconds to wake on
the next visit. For an always-on arena, switch the service to a paid instance type
(Starter), or deploy the same image to Railway, Fly.io or a small VPS.

Keep it to **one instance**: the arena lives in memory, so two instances would be two
separate worlds.

## How it works

- `server/` is the authority. It runs a 25 Hz loop that moves every snake, eats food,
  resolves collisions and broadcasts a snapshot to each player, culled to what they can
  see. The client never decides anything — it sends a heading and a boost flag.
- `public/` is a dependency-free canvas client: `render.js` draws the arena, snakes and
  glowing food; `world.js` smooths the 25 Hz snapshots between frames; `ui.js` owns the
  join screen, HUD, leaderboard and minimap.
- Tuning lives in `server/config.js` (arena size, speeds, boost cost, food density).

Protocol (JSON over WebSocket): client sends `{t:'join', name, color}` and
`{t:'input', a: heading, b: 0|1}`; server sends `{t:'joined'}`, `{t:'state', ...}` and
`{t:'death', score, rank, killer}`.
