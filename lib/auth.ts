import twilio from "twilio";
export function signed(
  url: string,
  signature: string | null,
  params: Record<string, string>,
  token = process.env.TWILIO_AUTH_TOKEN,
) {
  if (!token || !signature || !/^[A-Za-z0-9+/]{27}=$/.test(signature))
    return false;
  try {
    return twilio.validateRequest(token, signature, url, params);
  } catch {
    return false;
  }
}
export function relayOrigin() {
  const base = process.env.RELAY_ORIGIN || "";
  if (!/^https:\/\/[a-zA-Z0-9.-]+$/.test(base))
    throw Error("Missing HTTPS relay origin");
  return base.replace(/^https:/, "wss:");
}
