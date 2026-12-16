# Whisper AiML — Voice Dispatcher

[Open the dispatch console](https://whisper-dispatch.vercel.app) · [MIT license](LICENSE) · [Architecture](docs/architecture.md) · [Watch the call](https://youtu.be/cmJsG-HGqgI)

A driver finds the door locked. Can the dispatcher change a delivery window by phone, even if the driver interrupts with a correction? Try this fictional route in Dover, Delaware.

## Try it

1. Select **Call dispatcher** to get an eight-digit code. Dial **+1 346 603 5383** and enter the code. Use fictional details only. The dashboard updates as the call proceeds.
2. Say “I'm at delivery four eight two one. The building is locked.”
3. Interrupt the proposed morning window with “Actually, they can receive it after four today.”
4. Ask “How many extra minutes?” then “Yes, book it.” Look for the confirmed 4:30 PM stop and six-minute detour.
5. Hang up and request a new code from the same browser. Ask “What's the status of delivery 4821?” Your booking should persist. **Reset demo** starts over.

**Start simulation** runs a text scenario with optional browser speech, without Twilio or an AI model. Use the suggested correction or type a different request. Try 3 PM for an unavailable slot. Each browser gets its own fictional delivery, capacity and route times. Session access expires after 24 hours. No real dispatch, charges to a customer or outbound messages.

## Run your own

Use Node 22 and npm. Run `npm ci` and `npm test`. Run `npm run check` for type checking.

- Give the Next.js app a private PostgreSQL database in DATABASE_URL. Set the server-only variables in .env.local using .env.example. Tables initialize on first request. Start with `npm run dev` or `npm run build && npm start`. For database tests run `node --env-file=.env.local --import tsx --test test/*.test.ts` against an isolated test database.
- Deploy the web project to Vercel. Set PUBLIC_ORIGIN to its HTTPS origin and RELAY_ORIGIN to a separate HTTPS tunnel pointing to the voice process. Omit trailing slashes. Set DEMO_NUMBER in E.164 format plus the owning account's TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN. Enable ConversationRelay and configure the Twilio inbound voice webhook to POST to PUBLIC_ORIGIN/api/phone.
- On the voice host install dependencies with `npm ci`. Run an OpenAI-compatible tool-calling service on loopback. This build uses Qwen3 4B Instruct with an isolated Ollama server on port 11439. Export GPU_BASE_URL=http://127.0.0.1:11439/v1 and GPU_MODEL=qwen3:4b-instruct. Alternatively leave GPU_BASE_URL unset and export OPENAI_API_KEY and OPENAI_MODEL for hosted inference. For local Ollama, run `node server/preload.mjs` to warm the model before accepting calls. Run `npm run gpu` to exercise inference.
- Export PUBLIC_ORIGIN pointing to the dashboard. Run `npm run voice`. Expose only 127.0.0.1:8787 through the HTTPS tunnel with WebSocket support. Keep the inference server private. Verify /health, then make a test call. A temporary tunnel changes hostname when restarted. Update RELAY_ORIGIN and redeploy the dashboard after any change. For judging use a persistent named tunnel and monitor both services.
- For local development the simulator only requires the database. The browser microphone is optional and uses the browser's speech service. Use no real addresses or personal information. The demo stores short transcripts, not audio.

Built for the Twilio Voice AI Hackathon, Track 1. The call workflow, isolated route state, dashboard and GPU bridge were created for this entry. Model weights are external and retain their own licenses.
