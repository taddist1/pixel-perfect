import { expect, it } from "vitest";
import { isAllowedPushEndpoint } from "@/lib/push-endpoint";

it.each([
  "https://fcm.googleapis.com/fcm/send/example",
  "https://updates.push.services.mozilla.com/wpush/v2/example",
  "https://web.push.apple.com/example",
  "https://wns2-par02p.notify.windows.com/example",
])("accepts the browser push provider %s", (endpoint) => {
  expect(isAllowedPushEndpoint(endpoint)).toBe(true);
});

it.each([
  "http://fcm.googleapis.com/fcm/send/example",
  "https://example.com/webhook",
  "https://fcm.googleapis.com.example.org/send",
  "https://evilnotify.windows.com/example",
  "https://127.0.0.1/private",
  "https://fcm.googleapis.com:8443/send",
])("rejects an untrusted push destination %s", (endpoint) => {
  expect(isAllowedPushEndpoint(endpoint)).toBe(false);
});
