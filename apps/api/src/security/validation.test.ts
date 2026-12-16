import { describe, expect, it } from "vitest";
import { paginationSchema, uuidSchema } from "./validation.js";
describe("input validation", () => {
  it("bounds pagination", () => {
    expect(paginationSchema.parse({ page: "2", limit: "50" })).toEqual({ page: 2, limit: 50 });
    expect(paginationSchema.safeParse({ page: 1, limit: 1000 }).success).toBe(false);
  });
  it("accepts only UUID identifiers", () => {
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});
