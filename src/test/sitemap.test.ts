import { describe, expect, it } from "vitest";
import { sitemapXML } from "@/lib/sitemap";

describe("sitemap store URLs", () => {
  it("includes the portal and the used-store query URL", () => {
    const xml = sitemapXML("https://kahwaty.online", [{ path: "/souk" }, { path: "/souk?sec=used" }]);
    expect(xml).toContain("https://kahwaty.online/souk</loc>");
    expect(xml).toContain("https://kahwaty.online/souk?sec=used</loc>");
  });

  it("escapes query parameters and rejects external or fragment URLs", () => {
    const xml = sitemapXML("https://kahwaty.online", [{ path: "/souk?sec=used&city=الدار البيضاء" }]);
    expect(xml).toContain("sec=used&amp;city=");
    expect(() => sitemapXML("https://kahwaty.online", [{ path: "https://example.com/souk" }])).toThrow("Invalid sitemap path");
    expect(() => sitemapXML("https://kahwaty.online", [{ path: "/souk#used" }])).toThrow("Invalid sitemap path");
  });
});
