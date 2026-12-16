import { expect, it } from "vitest";
import { approvedGeneratingVideo } from "@/lib/ai-video-rules";

it("advances the explicitly approved second generating video after a reload", () => {
  const videos = [
    { id: "first", status: "generating" },
    { id: "second", status: "generating" },
  ];

  expect(approvedGeneratingVideo(videos, "second")?.id).toBe("second");
  expect(approvedGeneratingVideo(videos, null)).toBeUndefined();
});
