const PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

/** Browser subscriptions may target only known HTTPS Web Push providers. */
export function isAllowedPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return PUSH_HOSTS.has(host) || host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}
