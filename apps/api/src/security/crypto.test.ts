import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto.js";
describe("credential encryption", () => {
  it("encrypts and decrypts without storing plaintext", () => {
    const plain = "senha-super-secreta";
    const encrypted = encryptSecret(plain);
    expect(encrypted.encryptedPayload).not.toContain(plain);
    expect(decryptSecret(encrypted.encryptedPayload, encrypted.nonce, encrypted.authTag)).toBe(plain);
  });
  it("uses a fresh nonce for each encryption", () => {
    const a = encryptSecret("same"), b = encryptSecret("same");
    expect(a.nonce).not.toBe(b.nonce);
  });
});
