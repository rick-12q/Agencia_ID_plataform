import { Hono } from "hono";
import { z } from "zod";
import argon2 from "argon2";
import { randomBytes, createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { users, orgs, memberships, sessions, auditLogs } from "../db/schema.js";
import { config } from "../config.js";
export const authRoutes = new Hono();
const registerSchema = z.object({ organization: z.string().min(2).max(160), name: z.string().min(2).max(160), email: z.string().email().max(254), password: z.string().min(12).max(128) });
authRoutes.post("/register", async c => {
  if (config.NODE_ENV === "production") return c.json({ error: "Cadastro público desabilitado. Convites administrativos serão necessários." }, 403);
  const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
  const input = parsed.data;
  const email = input.email.toLowerCase();
  const slug = input.organization.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + randomBytes(3).toString("hex");
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  try {
    await db.transaction(async tx => {
      const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing) throw new Error("EMAIL_ALREADY_EXISTS");
      const [org] = await tx.insert(orgs).values({ name: input.organization, slug }).returning();
      if (!org) throw new Error("ORGANIZATION_CREATE_FAILED");
      const [user] = await tx.insert(users).values({ email, name: input.name, passwordHash }).returning();
      if (!user) throw new Error("USER_CREATE_FAILED");
      await tx.insert(memberships).values({ organizationId: org.id, userId: user.id, role: "ADMIN" });
      await tx.insert(auditLogs).values({ organizationId: org.id, actorUserId: user.id, action: "organization.created", resourceType: "organization", resourceId: org.id });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") return c.json({ error: "E-mail já cadastrado" }, 409);
    throw error;
  }
  return c.json({ message: "Organização criada. Faça login para entrar." }, 201);
});
authRoutes.post("/login", async c => {
  const body = z.object({ email: z.string().email(), password: z.string().min(1), organizationId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Dados inválidos" }, 400);
  const [user] = await db.select().from(users).where(eq(users.email, body.data.email.toLowerCase())).limit(1);
  if (!user || !user.active || !(await argon2.verify(user.passwordHash, body.data.password))) return c.json({ error: "Credenciais inválidas" }, 401);
  const membershipsFound = await db.select().from(memberships).where(eq(memberships.userId, user.id));
  const membership = body.data.organizationId ? membershipsFound.find(m => m.organizationId === body.data.organizationId) : membershipsFound[0];
  if (!membership) return c.json({ error: "Usuário sem organização" }, 403);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  await db.insert(sessions).values({ tokenHash, userId: user.id, organizationId: membership.organizationId, expiresAt });
  const secure = config.NODE_ENV === "production" ? "; Secure" : "";
  c.header("Set-Cookie", `id_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`);
  await db.insert(auditLogs).values({ organizationId: membership.organizationId, actorUserId: user.id, action: "auth.login", resourceType: "session" });
  return c.json({ user: { id: user.id, name: user.name, email: user.email }, organizationId: membership.organizationId, role: membership.role });
});
authRoutes.post("/logout", async c => {
  const token = c.req.header("Cookie")?.split(";").map(x => x.trim()).find(x => x.startsWith("id_session="))?.slice(11);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, createHash("sha256").update(decodeURIComponent(token)).digest("hex")));
  c.header("Set-Cookie", "id_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
  return c.json({ message: "Sessão encerrada" });
});