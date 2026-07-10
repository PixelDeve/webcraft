# Real MC Server feature — what's in this zip

- **index.html** — the game, unchanged in every way except a new
  "🖥 REAL MC SERVER" button on the main menu. Open it and it just works,
  same as before, no editing needed.
- **mc-proxy-worker/** — a Cloudflare Worker. This is the one piece that
  *can't* be embedded in an HTML file, because browsers can't open raw TCP
  sockets — only the Worker's `connect()` API can. You deploy this once;
  it's free on Cloudflare's free tier for this kind of usage.

## What you still need to do

1. Deploy the Worker — see `mc-proxy-worker/README.md` for the exact
   Termux/wrangler steps. You'll end up with a URL like
   `wss://mc-ws-proxy.YOURNAME.workers.dev/`.
2. Open `mc-proxy-worker/worker.js` and add your server's `host:port` to
   `ALLOWED_TARGETS` (it ships with a placeholder). Redeploy.
3. Open `index.html`, tap "🖥 REAL MC SERVER", paste that URL into
   "PROXY WORKER URL", fill in your server's host/port, and tap
   "📡 TEST CONNECTION". You should see the MOTD and player count.

## What the two buttons do

- **📡 TEST CONNECTION** — a Handshake + Status Request, exactly what a
  normal client does to show a server in the multiplayer list. Fully
  working — returns MOTD, version, and player count.
- **🔑 LOGIN DIAGNOSTIC** — logs in over **offline mode** (your server
  needs `online-mode=false`), then reports every raw packet it receives
  in Configuration/Play instead of guessing at how to parse them, since
  packet IDs shift between Minecraft versions. It's expected to
  disconnect itself ~15-20s in, once an unanswered Keep Alive times out —
  that's the diagnostic stopping cleanly, not a bug. This does **not**
  make the game itself playable against a real server yet; it's the
  groundwork for figuring out exactly what your server's version sends,
  so that state can be wired up next.
