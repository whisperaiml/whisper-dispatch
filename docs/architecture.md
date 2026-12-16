# How an interruption changes a delivery

```mermaid
flowchart LR
  Driver -->|telephone| Twilio
  Twilio -->|signed webhook and keypad input| Web[Next.js on Vercel]
  Twilio <-->|ConversationRelay WSS| Relay[Node on Windows WSL]
  Relay <-->|streamed tool selection| Model[Ollama on RTX 4070 Ti]
  Relay <-->|HTTPS session| Web
  Web <-->|conditional writes| DB[(Neon PostgreSQL)]
  Browser <-->|paired dashboard| Web
```

The driver enters a single-use code from the dashboard. Twilio handles recognition, speech synthesis and turn-taking. The Node service cancels unfinished inference when the driver interrupts. It sends the partial spoken sentence back for display and invalidates the previous offer. A model suggests a read tool. Application code checks explicit times, reads fictional capacity and supplies the spoken answer. Only a separate clear confirmation can commit the current proposal. PostgreSQL checks both the call lease and revision in a single update. Duplicate or stale turns cannot overwrite newer changes.

The example is a fixed demo day with one private delivery per browser. Detours are seeded travel times. There is no live mapping provider. On inference timeout a limited rule-based parser takes over. The app labels fallback, policy decisions, simulation and model results separately. Inference milliseconds exclude telephony and synthesis. The voice server logs prompt-to-send time. Neither measures when the caller first hears audio.

See [ConversationRelay events](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages) and [Twilio request validation](https://www.twilio.com/docs/usage/security).
