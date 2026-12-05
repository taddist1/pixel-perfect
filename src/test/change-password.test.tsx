import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ updateUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { updateUser: mocks.updateUser } } }));
import { ChangePassword } from "@/components/ChangePassword";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateUser.mockResolvedValue({ error: null });
});
afterEach(cleanup);

function fill(password = "New-password-987", confirmation = password) {
  render(<ChangePassword />);
  fireEvent.click(screen.getByRole("button", { name: "تغيير كلمة السر" }));
  fireEvent.change(screen.getByLabelText("كلمة السر الحالية"), { target: { value: "Old-password-123" } });
  fireEvent.change(screen.getByLabelText("كلمة السر الجديدة"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("تأكيد كلمة السر الجديدة"), { target: { value: confirmation } });
  fireEvent.submit(screen.getByRole("button", { name: "حفظ كلمة السر الجديدة" }).closest("form") as HTMLFormElement);
}

describe("Signed-in password changes", () => {
  it("sends the current password and the new password to the authenticated account", async () => {
    fill();
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledExactlyOnceWith({ password: "New-password-987", current_password: "Old-password-123" }));
    await screen.findByRole("status");
  });
  it("rejects mismatched confirmation", () => {
    fill("New-password-987", "Different-password-987");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("requires at least eight characters", () => {
    fill("Short7");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("requires the current password", () => {
    render(<ChangePassword />);
    fireEvent.click(screen.getByRole("button", { name: "تغيير كلمة السر" }));
    fireEvent.change(screen.getByLabelText("كلمة السر الجديدة"), { target: { value: "New-password-987" } });
    fireEvent.change(screen.getByLabelText("تأكيد كلمة السر الجديدة"), { target: { value: "New-password-987" } });
    fireEvent.submit(screen.getByRole("button", { name: "حفظ كلمة السر الجديدة" }).closest("form") as HTMLFormElement);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("does not accept an unchanged password", () => {
    fill("Old-password-123");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("does not report success when the current password is wrong", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "invalid_credentials", message: "Incorrect password" } });
    fill();
    await screen.findByRole("alert");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByLabelText("كلمة السر الحالية")).toBeInTheDocument();
  });
});