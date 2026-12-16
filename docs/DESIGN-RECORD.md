# Dispatch authentication and replay policy

## Decision and scope

Whisper AiML, December 16, 2026. The new demo authenticates Twilio callbacks and protects separate fictional delivery sessions. The dashboard, hosting provider, Twilio, tunnel provider, voice service, database and optional model provider are trusted within their roles. The voice host sees transcribed speech. Neither CDR metadata nor the model should be treated as a caller identity. No real delivery, payment or customer data is authorized. Session codes are suitable for a low-stakes public demo only.

## Protocol

[Twilio request validation](https://www.twilio.com/docs/usage/security) specifies HMAC-SHA1 with the Twilio account Auth Token, the full externally configured URL and the provider-defined encoding of sorted form parameters. Use the official twilio 6.4.1 SDK validateRequest with the full 20-byte Base64 tag. Node 22.21.1 web build, Node 22.23.5 voice service and ws 8.23.3. The web handler rejects repeated form keys, wrong destination, wrong account, malformed tags and unexpected query strings. The voice service relays the original handshake signature to the web handler for validation before access to model or dispatch state. Both HTTPS and WSS scheme representations of the configured callback and the provider's slash variant are supported. The path contains a server-issued one-time ticket.

Reference review included Real-World Cryptography chapter 3 pp. 53–55 and 58–63, current workspace TLS/replay guidance and the MAC, transport and custody checklist. TLS terminates at Vercel and Cloudflare. Local tunnel origin and Ollama use loopback. Hosted connections use platform certificate validation. The demonstration uses no application-layer encryption, key derivation, custom nonce allocator, or public-key signatures.

## Secrets and state

Keep the provider token and database credentials in server-side deployment secrets, outside source control. Restrict their use to the trusted web service. No Twilio token is installed on the voice host. The Twilio key is shared with other applications on this account. Coordinate rotation in Twilio and Vercel on exposure or retirement. Revoke a compromised token, refresh deployment secrets and repeat smoke testing. Do not restore old live session rows after recovery. Expire demo sessions and re-pair.

The server issues UUIDv4 cookies, tickets and call keys using Node crypto.randomUUID. HTTPS cookies are HTTP-only and SameSite Strict. Browser access expires after 24 hours. An eight-digit randomInt pairing code lasts ten minutes and can only be consumed once. Call SIDs deduplicate keypad submissions across restarts. Initial callbacks are read-only. Ticket and SID must match to obtain a call key. Setup has a 45-second lease. The relay limits unauthenticated setup to five seconds, concurrent connections to 12, frames to 16 KiB, utterances to 400 characters and calls to three minutes. Updates require a fresh lease and matching revision. Failed authorization never falls back to unauthenticated operation.

## Verification and limitations

Unit tests cover tampered parameters, wrong URLs and keys, malformed tags, stale revisions, concurrent writes, incorrect session pairing, replay and dropped calls. Run the opt-in relay smoke test with a private deployment environment via node --env-file=.env.local test/relay-smoke.mjs. One real self-call on the test line also verified the signed handshake and interruption path. No per-account provider request limit is enforced in the app. Configure provider-side spend controls before wider distribution. Avoid retaining access logs containing handshake URLs. Expired desk rows are purged at the next creation. SID replay records persist until project retirement. Possession of the database exposes demo transcripts and active session capabilities. The production trust boundary, provider limits, key rotation and full disaster recovery have not been audited.

## Hotel verification and callback

The web service keeps the Twilio Auth Token and PostgreSQL credentials. The new endpoints reuse the Twilio SDK and public-origin signature validation. Each outbound request checks the expected origin number, destination, account, job, action, phase and call SID when available. A job can advance only from its current recorded phase. A database update requires an explicit driver decision, and an independent one-time update gates the optional directions SMS.

The front desk always uses the dedicated project number. The driver callback uses the original inbound caller ID from a signed Twilio request. Caller ID is a routing address and does not identify a person. The project has no mechanism to supply an arbitrary callback destination through its browser or conversation. Synthetic self-calls may record both legs. Other calls omit the recording request. Real driver phone numbers and short transcripts are server-side operational data and must remain outside public artifacts. The public job strips telephone numbers, keypad codes and call SIDs.
