## A locked door, a moving route

A delivery driver arrives at stop 4821. The building is locked. Dispatch suggests tomorrow, but halfway through the answer the customer calls back. They can receive the package today after four. Can a voice agent drop its first suggestion, check the route and save the corrected time without making the driver start over?

## What Whisper AiML does

Call the dispatcher, interrupt it, ask what the detour costs in minutes, and approve a new time. The demo gives each caller an isolated fictional route. In the recorded call the dispatcher replaces a 9 AM offer with 4:30 PM, adds six minutes, waits for the driver's approval and reads back the saved booking.

## How it works

Twilio answers the call, collects a one-use keypad code, then connects ConversationRelay to a Node.js WebSocket service. Twilio handles speech recognition, interruption events and text-to-speech. Qwen3 4B Instruct runs on an RTX 4070 Ti in Windows Subsystem for Linux. It helps select dispatch tools. TypeScript checks spoken constraints against seeded availability and detour times. A separate confirmation step controls writes to Neon PostgreSQL. A Next.js dashboard on Vercel shows what the dispatcher heard, proposed and committed.

## What was hard

A driver can interrupt while the model is working or while the phone is already playing the answer. The relay aborts stale inference and discards the old offer. The database checks a session lease and a revision on every change. A stale or duplicate confirmation cannot overwrite a newer decision.

A cold model also exceeded the call's response budget. Preloading the model helped. A limited fallback parser covers common phrases during an inference outage. The dashboard distinguishes model inference time from the full time the caller waits for speech.

## Try the call

Open the dispatch console, select **Call dispatcher**, dial **+1 346 603 5383** and enter the displayed code. Say “I'm at delivery 4821 and the building is locked.” Interrupt with “Actually, they can receive it after four today.” Confirm, then call again with a fresh code from the same browser to check the status. Use fictional details only.

## What we built for this hackathon

The voice workflow, interruption handling, GPU bridge, transaction checks and dashboard are new for this entry. The video pairs audio from a real Twilio call by a scripted synthetic driver with a replay of its captured dashboard events. The next step is to compare response times across accents and noisy delivery environments.
