import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
  pathname: "/",
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search, "aria-label": ariaLabel }: { children: ReactNode; to: string; search?: Record<string, string>; "aria-label"?: string }) => (
    <a href={to} data-search={JSON.stringify(search)} aria-label={ariaLabel}>{children}</a>
  ),
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => string }) => (
    select({ location: { pathname: mocks.pathname } })
  ),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: {
    getUser: mocks.getUser,
    onAuthStateChange: mocks.onAuthStateChange,
  } },
}));

import { FloatingSignupButton } from "@/components/FloatingSignupButton";

beforeEach(() => {
  mocks.pathname = "/jobs";
  mocks.getUser.mockResolvedValue({ data: { user: null } });
  mocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
});

afterEach(cleanup);

describe("Floating signup button", () => {
  it("shows visitors a direct link to free registration", async () => {
    render(<FloatingSignupButton />);

    const link = await screen.findByRole("link", { name: "إنشاء حساب مجاني في قهوتي" });
    expect(link).toHaveAttribute("href", "/auth");
    expect(link).toHaveAttribute("data-search", JSON.stringify({ mode: "up" }));
  });

  it("waits on the homepage until the visitor scrolls past the hero doors", async () => {
    mocks.pathname = "/";
    render(<FloatingSignupButton />);

    await waitFor(() => expect(mocks.getUser).toHaveBeenCalled());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    Object.defineProperty(window, "scrollY", { value: 600, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    expect(await screen.findByRole("link", { name: "إنشاء حساب مجاني في قهوتي" })).toBeInTheDocument();
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("stays hidden for signed-in users", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "signed-in-user" } } });
    render(<FloatingSignupButton />);

    await waitFor(() => expect(mocks.getUser).toHaveBeenCalled());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("does not duplicate the registration page", async () => {
    mocks.pathname = "/auth";
    render(<FloatingSignupButton />);

    await waitFor(() => expect(mocks.getUser).toHaveBeenCalled());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
