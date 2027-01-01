// Loaded with `node --require` before the test server (playwright.config.ts).
// Stripe's and Twilio's addresses lead to the fake ones in fake-stripe.ts and
// fake-twilio.ts, and nothing outside this machine can be reached: no real
// charge, text message or email.
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const { syncBuiltinESMExports } = require("node:module");

const FAKES = {
  "api.stripe.com": Number(process.env.E2E_STRIPE_PORT ?? 3399),
  "api.twilio.com": Number(process.env.E2E_TWILIO_PORT ?? 3398),
};
const LOCAL = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0", "::"]);

const secureRequest = https.request;
https.request = function request(options, ...rest) {
  const port = FAKES[options?.hostname ?? options?.host];
  if (!port) return secureRequest.call(https, options, ...rest);
  const { path, method, headers } = options;
  const req = http.request({ host: "127.0.0.1", port, path, method, headers }, ...rest);
  // The Stripe client writes once a TLS socket is ready; this one is plain.
  req.once("socket", (socket) => socket.once("connect", () => socket.emit("secureConnect")));
  return req;
};
syncBuiltinESMExports();

function hostOf(args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (typeof first === "object") return first.path ? undefined : first.host;
  return typeof args[1] === "string" ? args[1] : undefined;
}

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function guarded(...args) {
  const host = hostOf(args);
  if (host === undefined || LOCAL.has(host)) return connect.apply(this, args);
  console.error(JSON.stringify({ event: "e2e_blocked", host }));
  process.nextTick(() => this.destroy(Object.assign(new Error("blocked in tests"), { code: "ECONNREFUSED" })));
  return this;
};
