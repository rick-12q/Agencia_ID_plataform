import { createMiddleware } from "hono/factory";
import { createHash } from "node:crypto";
import { eq, and, gt } from "drizzle-orm";
import { db } from "../db/client.js";
import { sessions, users, memberships } from "../db/schema.js";
export type AuthContext = { userId: string; organizationId: string; role: "ADMIN" | "EQUIPE" | "CLIENTE"; name: string };
declare module "hono" { interface ContextVariableMap { auth: AuthContext } }
export const requireAuth = createMiddleware(async (c, next) => {
  const raw = c.req.header("Cookie")?.split(";").map(x => x.trim()).find(x => x.startsWith("id_session="))?.slice(11);
  if (!raw) return c.json({ error: "Não autenticado" }, 401);
  const tokenHash = createHash("sha256").update(decodeURIComponent(raw)).digest("hex");
  const [session] = await db.select().from(sessions).where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date()))).limit(1);
  if (!session) return c.json({ error: "Sessão inválida ou expirada" }, 401);
  const [user] = await db.select().from(users).where(and(eq(users.id, session.userId), eq(users.active, true))).limit(1);
  const [membership] = await db.select().from(memberships).where(and(eq(memberships.userId, session.userId), eq(memberships.organizationId, session.organizationId))).limit(1);
  if (!user || !membership) return c.json({ error: "Acesso revogado" }, 401);
  c.set("auth", { userId: user.id, organizationId: session.organizationId, role: membership.role, name: user.name });
  await next();
});