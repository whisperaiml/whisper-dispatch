## Why we built it

A truck driver with 45 minutes left on shift needs two things at the same exit: a room and somewhere to keep a tractor with its 53-foot trailer. “Truck parking” on a hotel listing doesn't tell the driver whether the whole rig fits tonight. A dispatcher can check while the driver keeps moving.

## What the driver can do

Call Whisper AiML, tell it where you are on westbound I-70 in Ohio, and give it your remaining drive time. It checks the route against your vehicle and company budget. Ask how far the hotel is or which other properties list truck parking. Give permission for two calls, then hang up.

Whisper calls a controlled front desk, identifies itself as AI, asks about the room and complete rig, and requests the exact total on the keypad. It calls the driver back with the result. The driver hears the price before approving or declining. A confirmed demo reservation appears on the dispatch map with directions. Sending those directions by text requires separate permission.

## How it works

Twilio ConversationRelay handles streaming speech, turn-taking and interruptions on the driver call. A Node.js WebSocket service on our Windows/WSL GPU host connects to Ollama. The Next.js dispatcher combines vehicle and travel constraints with sourced property listings and precomputed road routes. Twilio Programmable Voice places the hotel call and callback. PostgreSQL tracks each call, quote and decision so a duplicate webhook cannot book twice.

## What we learned on the phone

A hotel can answer “yes” before giving the details. We tested that case: Whisper closed the request without a booking when it couldn't confirm the room and parking. Another test transcribed $89 as $99. We changed the front-desk workflow to collect the exact total on the keypad. Room, rig space, budget and driver approval must all be satisfied before the demo reservation is saved.

## Try it

Open the dispatch console and select **Call dispatcher**. Dial **+1 (346) 603-5383**, enter the one-time code, and say “I'm westbound in Ohio. I need a room with parking for my tractor and trailer.” Confirm the profile and authorize both calls. Hang up and answer the callback. To test the budget limit without placing a call, set the budget below $89 and use **Try browser walkthrough**.

The pilot covers three starting locations and three real Springfield properties. Road estimates and advertised amenities come from public sources. The front desk, nightly availability, rates and reservations are simulated. The controlled demo number plays distinct roles so judges can repeat the workflow without contacting a hotel.
