import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { interpret } from "./model";
import type { Desk } from "../lib/dispatch";
const origin = process.env.PUBLIC_ORIGIN;
if (!origin || !/^https:\/\/[\w.-]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(origin))
  throw Error("Set PUBLIC_ORIGIN");
const server = createServer((req, res) => {
  if (req.url === "/health") {
    res.setHeader("Content-Type", "application/json");
    res.end('{"service":"whisper-dispatch","workflows":["delivery","trucking"]}');
  } else {
    res.writeHead(404);
    res.end();
  }
});
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 16384,
  perMessageDeflate: false,
});
server.on("upgrade", (req, socket, head) => {
  const ticket = req.url?.match(/^\/relay\/([a-f0-9-]{36})$/)?.[1];
  const signature = req.headers["x-twilio-signature"];
  if (!ticket || typeof signature !== "string" || wss.clients.size >= 12)
    return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    let key = "",
      desk: Desk,
      active: AbortController | undefined,
      seq = 0,
      started = false;
    const limit = setTimeout(() => ws.close(), 5000);
    const max = setTimeout(() => ws.close(), 180000);
    async function api(body: object) {
      const r = await fetch(origin + "/api/relay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(7000),
        redirect: "error",
      });
      if (!r.ok) throw Error("Rejected session");
      return r.json();
    }
    function speak(token: string) {
      if (ws.readyState === WebSocket.OPEN)
        ws.send(
          JSON.stringify({
            type: "text",
            token,
            last: true,
            interruptible: true,
          }),
        );
    }
    let queue = Promise.resolve();
    function cancel() {
      seq++;
      active?.abort();
    }
    ws.on("close", () => {
      cancel();
      clearTimeout(max);
      clearTimeout(limit);
      void queue
        .finally(() => (key ? api({ action: "close" }) : null))
        .catch(() => {});
    });
    ws.on("error", () => ws.terminate());
    ws.on("message", (raw) => {
      let m;
      try {
        m = JSON.parse(raw.toString());
        if (!m || typeof m !== "object") throw Error();
      } catch {
        return ws.close(1008);
      }
      if (!started && m.type !== "setup") return ws.close(1008);
      if (m.type === "setup") {
        if (started) return ws.close(1008);
        started = true;
        queue = queue
          .then(async () => {
            const result = await api({
              action: "connect",
              ticket,
              signature,
              sid: m.callSid,
            });
            key = result.key;
            desk = result.data;
            clearTimeout(limit);
          })
          .catch(() => ws.close(1008));
        return;
      }
      if (m.type === "error") return ws.close();
      if (m.type === "interrupt") {
        cancel();
        queue = queue
          .then(async () => {
            if (key)
              desk = (
                await api({
                  action: "interrupt",
                  revision: desk.revision,
                  heard: m.utteranceUntilInterrupt,
                })
              ).data;
          })
          .catch(() => ws.close());
        return;
      }
      if (
        m.type !== "prompt" ||
        m.last !== true ||
        typeof m.voicePrompt !== "string"
      )
        return;
      const speech = m.voicePrompt.trim();
      if (!speech || speech.length > 400)
        return speak("Please say that in a shorter sentence.");
      cancel();
      const turn = seq,
        start = Date.now();
      const controller = (active = new AbortController());
      queue = queue
        .then(async () => {
          if (turn !== seq || !key) return;
          const result = await interpret(speech, desk, controller.signal);
          if (turn !== seq) return;
          const response = await api({
            action: "turn",
            revision: desk.revision,
            speech,
            ...result,
            ms: Date.now() - start,
          });
          desk = response.data;
          if (turn === seq) {
            speak(desk.lines.at(-1)!.text);
            console.log(
              "turn",
              result.source,
              "prompt-to-send-ms",
              Date.now() - start,
            );
          }
        })
        .catch(() => {
          if (seq === turn) {
            speak(
              "I lost the connection. Please call back and check your delivery status.",
            );
            setTimeout(() => ws.close(), 4000);
          }
        });
    });
  });
});
server.listen(
  Number(process.env.PORT || 8787),
  process.env.HOST || "127.0.0.1",
  () => console.log("Whisper Dispatch relay listening"),
);
