// Keep the dedicated Ollama model resident across calls. Run after starting Ollama.
const base = new URL(process.env.GPU_BASE_URL || "http://127.0.0.1:11439/v1");
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
  throw Error("Expected a loopback Ollama service");
const model = process.env.GPU_MODEL || "qwen3:4b-instruct";
const r = await fetch(new URL("/api/generate", base), {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ model, stream: false, keep_alive: -1 }),
  signal: AbortSignal.timeout(180000),
});
if (!r.ok || !(await r.json()).done)
  throw Error("Failed to preload the local model");
console.log("Loaded", model);
