import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readLocalPreference, writeLocalPreference } from "@/lib/browser-storage";
import { LanguageSwitch } from "@/components/LanguageSwitch";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("optional browser preferences", () => {
  it("returns no saved preference when the storage property is denied", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });
    expect(readLocalPreference("qahwati_city")).toBeNull();
    expect(writeLocalPreference("qahwati_city", "الدار البيضاء")).toBe(false);
  });

  it("handles denied reads and exhausted storage without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    expect(readLocalPreference("qahwati_jobs_seen_at")).toBeNull();
    expect(writeLocalPreference("qahwati_jobs_seen_at", "2026-12-13T12:02:00Z")).toBe(false);
  });

  it("preserves saved preferences when storage is available", () => {
    expect(writeLocalPreference("qahwati_city", "الدار البيضاء")).toBe(true);
    expect(readLocalPreference("qahwati_city")).toBe("الدار البيضاء");
  });

  it("mounts the shared language switch in Arabic when storage is blocked", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });
    expect(() => render(<LanguageSwitch />)).not.toThrow();
    expect(screen.getByRole("button").textContent).toContain("Français");
    screen.getByRole("button").click();
    expect(screen.getByRole("button").textContent).toContain("Français");
  });
});