import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn(), navigate: vi.fn(), invalidate: vi.fn(), removePhotos: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: mocks.rpc,
  auth: { getUser: mocks.getUser, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) },
} }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock("@/lib/souk-photos", () => ({ removeListingPhotos: mocks.removePhotos }));
import { AdminListingActions } from "@/components/souk/AdminListingActions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "admin-1" } }, error: null });
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.removePhotos.mockResolvedValue(undefined);
  mocks.invalidate.mockResolvedValue(undefined);
});
afterEach(cleanup);
const photos = ["seller/listing/photo.jpg"];
function mount() { render(<AdminListingActions listingId="listing-1" photos={photos} />); }
async function open() { mount(); fireEvent.click(await screen.findByRole("button", { name: "مسح الإعلان" })); }

describe("admin listing deletion", () => {
  it("keeps controls hidden from non-admin accounts", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    mount();
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("has_role", { _user_id: "admin-1", _role: "admin" }));
    expect(screen.queryByRole("button", { name: "مسح الإعلان" })).toBeNull();
  });
  it("fails closed if role verification fails", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "failed" } });
    mount();
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "مسح الإعلان" })).toBeNull();
  });
  it("requires a reason and explicit final confirmation", async () => {
    await open();
    expect(screen.getByRole("button", { name: "تأكيد المسح النهائي" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("سبب المسح"), { target: { value: "  إعلان ديال التجربة  " } });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "تأكيد المسح النهائي" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/souk" }));
    expect(mocks.rpc).toHaveBeenLastCalledWith("admin_moderate_listing", { _id: "listing-1", _action: "delete", _reason: "إعلان ديال التجربة" });
    expect(mocks.removePhotos).toHaveBeenCalledWith(photos);
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ["souk"] });
  });
  it("does not remove photos or leave the page when the database rejects deletion", async () => {
    await open();
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "not_allowed" } });
    fireEvent.change(screen.getByLabelText("سبب المسح"), { target: { value: "إعلان ديال التجربة" } });
    fireEvent.click(screen.getByRole("button", { name: "تأكيد المسح النهائي" }));
    await screen.findByRole("alert");
    expect(mocks.removePhotos).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it("cancels without deleting the listing", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
    expect(screen.getByRole("button", { name: "مسح الإعلان" })).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.removePhotos).not.toHaveBeenCalled();
  });
});