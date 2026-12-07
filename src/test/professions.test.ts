import { expect, it } from "vitest";
import { professions } from "@/lib/constants";

it("offers café manager as a profession without changing the first profession", () => {
  expect(professions).toContain("مسير مقهى");
  expect(professions[0]).toBe("موزع القهوة");
});
