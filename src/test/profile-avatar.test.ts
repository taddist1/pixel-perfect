import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ upload: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  storage: { from: () => ({ upload: mocks.upload }) },
  from: () => ({ update: mocks.update }),
} }));
import { prepareProfileAvatar, uploadProfileAvatar } from "@/lib/profile-avatar";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upload.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
  mocks.select.mockReturnValue({ single: mocks.single });
  mocks.single.mockResolvedValue({ data: { id: "test-user" }, error: null });
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 6000, height: 4000, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback) {
    expect(this.width).toBe(1024);
    expect(this.height).toBe(683);
    callback(new Blob(["compressed-image"], { type: "image/jpeg" }));
  });
  vi.stubGlobal("URL", { createObjectURL: vi.fn().mockReturnValue("blob:preview") });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Profile avatar upload", () => {
  it("resizes large camera photos before uploading", async () => {
    const result = await prepareProfileAvatar(new File([new Uint8Array(6 * 1024 * 1024)], "camera.jpg", { type: "image/jpeg" }));
    expect(result.size).toBeLessThan(5 * 1024 * 1024);
    expect(result.type).toBe("image/jpeg");
  });
  it("persists the uploaded path to the same user's profile before reporting success", async () => {
    const result = await uploadProfileAvatar("test-user", new File(["photo"], "photo.jpg", { type: "image/jpeg" }));
    expect(mocks.upload).toHaveBeenCalledWith(result.path, expect.any(Blob), { contentType: "image/jpeg" });
    expect(result.path.startsWith("test-user/avatar-")).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({ avatar_url: result.path, updated_at: expect.any(String) });
    expect(mocks.eq).toHaveBeenCalledWith("id", "test-user");
    expect(mocks.single).toHaveBeenCalledOnce();
    expect(result.preview).toBe("blob:preview");
  });
  it("does not change the profile when storage rejects an upload", async () => {
    mocks.upload.mockResolvedValue({ error: { message: "failure" } });
    await expect(uploadProfileAvatar("test-user", new File(["photo"], "photo.jpg", { type: "image/jpeg" }))).rejects.toThrow();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("does not show a successful preview when saving the path fails", async () => {
    mocks.single.mockResolvedValue({ error: { message: "failure" } });
    await expect(uploadProfileAvatar("test-user", new File(["photo"], "photo.jpg", { type: "image/jpeg" }))).rejects.toThrow();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it("rejects non-image files", async () => {
    await expect(prepareProfileAvatar(new File(["video"], "video.mp4", { type: "video/mp4" }))).rejects.toThrow();
    expect(createImageBitmap).not.toHaveBeenCalled();
  });
});