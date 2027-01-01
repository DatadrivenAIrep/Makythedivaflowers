// Twilio for the end-to-end tests: it keeps what the shop texts, and signs what
// a person texts back the way Twilio does. only-this-machine.cjs leads here.
import http from "node:http";
import twilio from "twilio";

const TWILIO_PORT = Number(process.env.E2E_TWILIO_PORT ?? 3398);

/** What the shop has in its settings. Nothing outside the tests accepts them. */
export const FAKE_TWILIO = { sid: "AC00000000000000000000000000000000", token: "test-twilio-token", from: "+15165550199" };

type Text = { to: string; body: string };

export async function startFakeTwilio(port = TWILIO_PORT) {
  const texts: Text[] = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const form = new URLSearchParams(body);
    texts.push({ to: form.get("To") ?? "", body: form.get("Body") ?? "" });
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ sid: `SM_test_${texts.length}`, status: "queued" }));
  });
  await new Promise<void>((ready, failed) => {
    server.once("error", failed);
    server.listen(port, "127.0.0.1", ready);
  });
  const close = () => new Promise<void>((done) => {
    server.close(() => done());
    server.closeAllConnections();
  });
  /** `phone`: 10 digits. */
  const textsTo = (phone: string) => texts.filter((t) => t.to === `+1${phone}`).map((t) => t.body);
  return { textsTo, close };
}

/** A text from `phone` to the shop, as Twilio posts it. */
export function signedText(baseURL: string, phone: string, body: string): { form: Record<string, string>; headers: Record<string, string> } {
  const form = { From: `+1${phone}`, To: FAKE_TWILIO.from, Body: body, MessageSid: `SM_reply_${Date.now()}` };
  const { protocol } = new URL(baseURL);
  const signature = twilio.getExpectedTwilioSignature(FAKE_TWILIO.token, `${baseURL}/api/twilio/inbound`, form);
  return { form, headers: { "x-twilio-signature": signature, "x-forwarded-proto": protocol.replace(":", "") } };
}
