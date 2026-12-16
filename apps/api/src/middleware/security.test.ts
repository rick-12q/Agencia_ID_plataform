import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { requestSecurity } from "./security.js";
describe("request security middleware", () => {
  it("rejects state-changing requests from an untrusted origin", async () => {
    const app = new Hono();
    app.use("*", requestSecurity);
    app.post("/mutate", c => c.text("changed"));
    const response = await app.request("/mutate", { method: "POST", headers: { Origin: "https://untrusted.example" } });
    expect(response.status).toBe(403);
  });
  it("adds security headers to successful requests", async () => {
    const app = new Hono();
    app.use("*", requestSecurity);
    app.get("/", c => c.text("ok"));
    const response = await app.request("/");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  });
});
