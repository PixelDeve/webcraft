// mc-proxy-worker/worker.js
//
// A tiny WebSocket <-> TCP relay, deployed as a Cloudflare Worker.
//
// WHY THIS EXISTS:
// Browsers can only open HTTP/WebSocket connections — they can never open a
// raw TCP socket, which is what the real Minecraft Java Edition protocol
// requires. This Worker is the bridge: your browser game opens a WebSocket
// to this Worker, the Worker opens a real TCP connection to your Minecraft
// server, and every byte is relayed in both directions. From the Minecraft
// server's point of view, it's a totally normal client connection.
//
// This uses Cloudflare's `connect()` API (from "cloudflare:sockets"), which
// lets a Worker open outbound TCP sockets. Full docs:
// https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
//
// SECURITY: this only relays to servers you explicitly list below. This is
// deliberate — an open relay that forwards to *any* host:port is an easy
// abuse target (people can tunnel arbitrary TCP traffic through your
// Cloudflare account), which risks your Worker getting suspended. Keep this
// list to your own server(s).

import { connect } from "cloudflare:sockets";

const ALLOWED_TARGETS = new Set([
  // "host:port" — add your Minecraft server(s) here.
  "telepor.mcsh.io:25565",
  // "teleport.redstone.cloud:25565",
]);

export default {
  async fetch(request) {
    const url = new URL(request.url);

    // Plain HTTP request (not a WebSocket upgrade) — show a small status page.
    // Useful for confirming the Worker itself deployed correctly.
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response(
        "Minecraft WebSocket<->TCP proxy is running.\n" +
        "Connect with: wss://<this-worker>/?target=host:port\n" +
        "Allowed targets: " + [...ALLOWED_TARGETS].join(", "),
        { status: 200, headers: { "content-type": "text/plain" } }
      );
    }

    const target = url.searchParams.get("target");
    if (!target || !ALLOWED_TARGETS.has(target)) {
      return new Response("Unknown or disallowed target: " + target, { status: 403 });
    }
    const [host, portStr] = target.split(":");
    const port = parseInt(portStr, 10);

    const wsPair = new WebSocketPair();
    const [client, server] = Object.values(wsPair);
    server.accept();

    let socket, writer;
    try {
      socket = connect({ hostname: host, port });
      writer = socket.writable.getWriter();
    } catch (err) {
      server.close(1011, "Could not open TCP connection: " + err.message);
      return new Response(null, { status: 101, webSocket: client });
    }

    // Browser -> Minecraft server
    server.addEventListener("message", async (event) => {
      const chunk = event.data instanceof ArrayBuffer
        ? new Uint8Array(event.data)
        : new TextEncoder().encode(event.data);
      try {
        await writer.write(chunk);
      } catch (err) {
        try { server.close(1011, "Upstream write failed"); } catch (e) {}
      }
    });

    server.addEventListener("close", () => {
      try { writer.close(); } catch (e) {}
    });

    // Minecraft server -> browser
    (async () => {
      const reader = socket.readable.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          server.send(value);
        }
      } catch (err) {
        // upstream closed/errored — fall through to cleanup below
      } finally {
        try { server.close(1000, "Upstream closed"); } catch (e) {}
      }
    })();

    return new Response(null, { status: 101, webSocket: client });
  },
};
