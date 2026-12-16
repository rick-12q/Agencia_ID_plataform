import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { allowRoles } from "./permissions.js";
import type { AuthContext } from "./auth.js";
function appFor(role: AuthContext["role"]) {
  const app = new Hono();
  app.use("*", async (c, next) => {
    c.set("auth", { userId: "user-1", organizationId: "org-1", role, name: "Test" });
    await next();
  });
  app.get("/admin", allowRoles("ADMIN"), c => c.text("ok"));
  return app;
}
describe("role authorization", () => {
  it("allows an administrator", async () => {
    const response = await appFor("ADMIN").request("/admin");
    expect(response.status).toBe(200);
  });
  it("denies a client from the administrative route", async () => {
    const response = await appFor("CLIENTE").request("/admin");
    expect(response.status).toBe(403);
  });
});
