import { createMiddleware } from "hono/factory";
import { config } from "../config.js";
const authHits = new Map<string, { count: number; reset: number }>();
export const requestSecurity = createMiddleware(async (c, next) => {
  const method = c.req.method.toUpperCase();
  const origin = c.req.header("Origin");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && origin && origin !== config.APP_ORIGIN) return c.json({ error: "Origem não autorizada" }, 403);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("X-Frame-Options", "DENY");
  c.header("Cache-Control", "no-store");
  await next();
});
export const authRateLimit = createMiddleware(async (c, next) => {
  const key = (c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || "local") + ":" + c.req.path;
  const now = Date.now(), record = authHits.get(key);
  if (!record || record.reset < now) authHits.set(key, { count: 1, reset: now + 60_000 });
  else if (record.count >= 10) return c.json({ error: "Muitas tentativas. Aguarde um minuto." }, 429);
  else record.count++;
  if (authHits.size > 5000) for (const [k, v] of authHits) if (v.reset < now) authHits.delete(k);
  await next();
});
