import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

function commands() {
  return (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY", "G-FSH6HY17ER");
  localStorage.clear();
  document.head.querySelectorAll('script[src*="googletagmanager"]').forEach((script) => script.remove());
  document.head.querySelectorAll('script[src*="connect.facebook.net"]').forEach((script) => script.remove());
  window.dataLayer = [];
  delete window.gtag;
  delete window.fbq;
  delete window._fbq;
  vi.stubGlobal("location", { hostname: "kahwaty.online", origin: "https://kahwaty.online" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Analytics accuracy", () => {
  it("disables the automatic initial view and records one view per route visit", async () => {
    const { initAnalytics, trackPageView } = await import("./analytics");
    initAnalytics();
    initAnalytics();
    trackPageView("/");
    trackPageView("/");
    trackPageView("/jobs");
    trackPageView("/jobs");
    trackPageView("/");
    expect(commands().filter(([name]) => name === "config")).toEqual([
      ["config", "G-FSH6HY17ER", { send_page_view: false }],
    ]);
    expect(commands().filter(([name, event]) => name === "event" && event === "page_view").map(([, , params]) => (params as { page_path: string }).page_path)).toEqual(["/", "/jobs", "/"]);
    expect(document.head.querySelectorAll('script[src*="googletagmanager"]')).toHaveLength(1);
  });

  it("keeps analytics storage denied until acceptance without another page view", async () => {
    const { CONSENT_KEY, initAnalytics, trackPageView } = await import("./analytics");
    initAnalytics();
    trackPageView("/");
    expect(commands()[0]).toEqual(["consent", "default", {
      analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    }]);
    localStorage.setItem(CONSENT_KEY, "accepted");
    initAnalytics();
    expect(commands()).toContainEqual(["consent", "update", { analytics_storage: "granted" }]);
    expect(commands().filter(([name]) => name === "event")).toHaveLength(1);
  });

  it.each([null, "denied"])("does not load Meta Pixel without consent (%s)", async (value) => {
    const { CONSENT_KEY, initAnalytics, trackPageView, trackSignUp, trackTechnicianWhatsapp } = await import("./analytics");
    if (value) localStorage.setItem(CONSENT_KEY, value);
    initAnalytics();
    trackPageView("/");
    trackSignUp("phone", "tech");
    trackTechnicianWhatsapp();
    expect(document.head.querySelectorAll('script[src*="connect.facebook.net"]')).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
  });

  it.each(["granted", "2026-12-31T00:00:00.000Z"])("loads Meta Pixel and sends the current PageView after consent (%s)", async (value) => {
    const { CONSENT_KEY, initAnalytics, trackPageView } = await import("./analytics");
    localStorage.setItem(CONSENT_KEY, value);
    initAnalytics();
    trackPageView("/");
    expect(document.head.querySelectorAll('script[src*="connect.facebook.net"]')).toHaveLength(1);
    expect(window.fbq?.queue).toContainEqual(["track", "PageView"]);
  });

  it.each(["localhost", "id-preview--example.lovable.app"])("excludes %s from live reports", async (hostname) => {
    vi.stubGlobal("location", { hostname, origin: `https://${hostname}` });
    const { initAnalytics, trackPageView, trackSignUp } = await import("./analytics");
    initAnalytics();
    trackPageView("/");
    trackSignUp("email");
    trackSignUp("phone");
    expect(commands()).toEqual([]);
    expect(document.head.querySelectorAll('script[src*="googletagmanager"]')).toHaveLength(0);
  });

  it.each(["email", "phone"] as const)("sends sign_up with method %s and loads the tag on direct registration", async (method) => {
    const { trackSignUp } = await import("./analytics");
    trackSignUp(method);
    expect(commands().filter(([name, event]) => name === "event" && event === "sign_up")).toEqual([
      ["event", "sign_up", { method }],
    ]);
    expect(commands()).toContainEqual(["config", "G-FSH6HY17ER", { send_page_view: false }]);
    expect(document.head.querySelectorAll('script[src*="googletagmanager"]')).toHaveLength(1);
  });
});