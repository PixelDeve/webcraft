# Minecraft WebSocket↔TCP proxy (Cloudflare Worker)

Deploys from Termux, same Cloudflare account you already use for Pages.

## 1. Edit the allow-list

Open `worker.js` and put your real server address in `ALLOWED_TARGETS`:

```js
const ALLOWED_TARGETS = new Set([
  "play.dokanmc.net:25565",   // <-- your DokanMC address:port
]);
```

Only hosts listed here can be reached through the proxy. This is intentional —
it stops the Worker from becoming an open relay for arbitrary TCP traffic.

## 2. Deploy from Termux

```bash
pkg install nodejs -y        # if not already installed
npm install -g wrangler
cd mc-proxy-worker
wrangler login                # opens a browser once to authorize
wrangler deploy
```

Wrangler will print your Worker's URL, something like:

```
https://mc-ws-proxy.<your-subdomain>.workers.dev
```

## 3. Sanity check

Visit that URL in a normal browser tab (plain HTTPS, not wss://). You should
see the "proxy is running" status text with your allowed targets listed. If
you get an error instead, `wrangler tail` (run from Termux) streams live logs
from the Worker while you retry.

## 4. Use it

From the game/test page, connect with:

```
wss://mc-ws-proxy.<your-subdomain>.workers.dev/?target=play.dokanmc.net:25565
```

The `target` must exactly match an entry in `ALLOWED_TARGETS` (including the
port), or the Worker responds with 403.

## Notes

- Each open connection counts toward Workers' concurrent-connection limits —
  fine for personal/small-scale use, but don't expect it to hold thousands of
  simultaneous players.
- Port 25565 (default Minecraft) is not restricted by Cloudflare. Port 25
  (SMTP) is blocked by the platform and a few other things are disallowed
  (localhost, Cloudflare's own IP ranges) — none of that affects a normal
  Minecraft server.
- If you ever want this proxy to also relay to a different server temporarily,
  add it to `ALLOWED_TARGETS` and redeploy (`wrangler deploy`) — no need to
  reconnect anything on the client side beyond changing the `target=` value.
