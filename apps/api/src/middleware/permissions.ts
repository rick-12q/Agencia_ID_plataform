import { createMiddleware } from "hono/factory";
import type { AuthContext } from "./auth.js";
export const allowRoles = (...roles: AuthContext["role"][]) => createMiddleware(async (c, next) => {
  if (!roles.includes(c.get("auth").role)) return c.json({ error: "Permissão insuficiente" }, 403);
  await next();
});