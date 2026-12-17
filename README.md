# Whisper AiML — The Trucking Dispatcher

[Open the dispatch console](https://whisper-dispatch.vercel.app) · [Watch the three-call demo](https://youtu.be/eGhqb54N5Mo) · [MIT license](LICENSE) · [Architecture](docs/architecture.md)

A driver on westbound I-70 needs a room tonight and somewhere to park a tractor with a 53-foot trailer. Whisper finds a reachable option, calls a controlled front desk, and calls the driver back with room availability, rig space and the exact total. The driver gets the final say.

## Try the dispatcher

1. Open the console. The demo driver starts at Ohio I-70 exit 79 with 45 minutes remaining, a 53-foot trailer and a $125 budget. Select **Edit** to change those constraints or choose a different hotel on the map.
2. Select **Call dispatcher**. From a US phone with caller ID, dial **+1 (346) 603-5383** and enter the displayed code. Say “I need a room tonight with parking for my rig.” Confirm or correct the driver profile.
3. Authorize both the verification call and the callback. Hang up. The dispatcher calls the controlled front desk and checks the exact price by keypad.
4. Answer the callback. Press **1** to save the demo reservation or **2** to decline. Directions appear with the confirmation. Text delivery requires a separate opt-in.
5. Try a different outcome using **Try browser walkthrough**. Set an $80 budget or select Red Roof Inn and watch the dispatcher close the job without a reservation.

The pilot searches three sourced Springfield hotel listings from three westbound Ohio starting points. Drive times and map geometry are cached road estimates. Live traffic and commercial-vehicle restrictions are outside this pilot. Room inventory, nightly prices and reservations are simulated. The Twilio workflow uses actual calls. The browser walkthrough requires no phone. The original [delivery rescheduling demo](https://whisper-dispatch.vercel.app/delivery) is also available.

## Run your own

Use Node 22 and npm. Run `npm ci` and `npm test`. Run `npm run check` for type checking.

- Give the Next.js app a private PostgreSQL database in DATABASE_URL. Set the server-only variables in .env.local using .env.example. Tables initialize on first request. Start with `npm run dev` or `npm run build && npm start`. For database tests run `node --env-file=.env.local --import tsx --test test/*.test.ts` against an isolated test database.
- Deploy the web project to Vercel. Set PUBLIC_ORIGIN to its HTTPS origin and RELAY_ORIGIN to a separate HTTPS tunnel pointing to the voice process. Omit trailing slashes. Set DEMO_NUMBER in E.164 format plus the owning account's TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN. Enable ConversationRelay and configure the Twilio inbound voice webhook to POST to PUBLIC_ORIGIN/api/phone.
- On the voice host install dependencies with `npm ci`. Run an OpenAI-compatible tool-calling service on loopback. This build uses Qwen3 4B Instruct with an isolated Ollama server on port 11439. Export GPU_BASE_URL=http://127.0.0.1:11439/v1 and GPU_MODEL=qwen3:4b-instruct. Alternatively leave GPU_BASE_URL unset and export OPENAI_API_KEY and OPENAI_MODEL for hosted inference. For local Ollama, run `node server/preload.mjs` to warm the model before accepting calls. Run `npm run gpu` to exercise inference.
- Export PUBLIC_ORIGIN pointing to the dashboard. Run `npm run voice`. Expose only 127.0.0.1:8787 through the HTTPS tunnel with WebSocket support. Keep the inference server private. Verify /health, then make a test call. A temporary tunnel changes hostname when restarted. Update RELAY_ORIGIN and redeploy the dashboard after any change. For judging use a persistent named tunnel and monitor both services.
- For local development the simulator only requires the database. The browser microphone is optional and uses the browser's speech service. Use no real addresses or personal information. Ordinary driver calls store workflow events and short transcripts. The authorized synthetic demo records calls between the project number and itself.

Built for the Twilio Voice AI Hackathon, Track 1. The call workflow, isolated route state, dashboard and GPU bridge were created for this entry. Model weights are external and retain their own licenses.
