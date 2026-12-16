import { describe, expect, it } from "vitest";
import { LocalStorageAdapter } from "./provider.js";
describe("local storage adapter", () => {
  it("rejects path traversal keys", async () => {
    const adapter = new LocalStorageAdapter();
    await expect(adapter.read("../../outside")).rejects.toThrow("Invalid storage key");
  });
  it("rejects non-UUID organization identifiers", async () => {
    const adapter = new LocalStorageAdapter();
    await expect(adapter.save("../outside", "00000000-0000-4000-8000-000000000000", Buffer.from("x"))).rejects.toThrow("Invalid storage identifier");
  });
});
