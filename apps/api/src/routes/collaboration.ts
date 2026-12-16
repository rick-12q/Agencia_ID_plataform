import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import { db } from "../db/client.js";
import { approvals, calendarEvents, invitations, memberships, notifications, orgs, projects, taskComments, tasks, users, credentialVault, auditLogs } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
import { encryptSecret, decryptSecret } from "../security/crypto.js";
export const collaborationRoutes = new Hono();
collaborationRoutes.post("/invitations/accept", async c => {
  const p = z.object({ token: z.string().min(32), name: z.string().min(2).max(160), password: z.string().min(12).max(128) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const tokenHash = createHash("sha256").update(p.data.token).digest("hex");
  const [invite] = await db.select().from(invitations).where(and(eq(invitations.tokenHash, tokenHash), gt(invitations.expiresAt, new Date()), isNull(invitations.acceptedAt))).limit(1);
  if (!invite) return c.json({ error: "Convite inválido ou expirado" }, 400);
  const email = invite.email.toLowerCase();
  let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) [user] = await db.insert(users).values({ email, name: p.data.name, passwordHash: await argon2.hash(p.data.password, { type: argon2.argon2id }) }).returning();
  const [membership] = await db.select().from(memberships).where(and(eq(memberships.userId, user.id), eq(memberships.organizationId, invite.organizationId))).limit(1);
  if (!membership) await db.insert(memberships).values({ userId: user.id, organizationId: invite.organizationId, role: invite.role });
  await db.update(invitations).set({ acceptedAt: new Date() }).where(eq(invitations.id, invite.id));
  return c.json({ message: "Convite aceito. Faça login." });
});
collaborationRoutes.use("*", requireAuth);
collaborationRoutes.post("/invitations", allowRoles("ADMIN"), async c => {
  const p = z.object({ email: z.string().email().max(254), role: z.enum(["EQUIPE", "CLIENTE"]) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const token = randomBytes(32).toString("base64url");
  const [invite] = await db.insert(invitations).values({ organizationId: c.get("auth").organizationId, email: p.data.email.toLowerCase(), role: p.data.role, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 7 * 86400000) }).returning({ id: invitations.id, email: invitations.email, expiresAt: invitations.expiresAt });
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "invitation.created", resourceType: "invitation", resourceId: invite.id });
  return c.json({ ...invite, token, instruction: "Copie o token e envie por um canal seguro. Nenhum e-mail é enviado automaticamente." }, 201);
});
collaborationRoutes.get("/calendar", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(calendarEvents).where(eq(calendarEvents.organizationId, c.get("auth").organizationId)).orderBy(calendarEvents.startsAt)));
collaborationRoutes.post("/calendar", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ title: z.string().min(2).max(180), description: z.string().max(5000).optional(), startsAt: z.string().datetime(), endsAt: z.string().datetime().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const [event] = await db.insert(calendarEvents).values({ ...p.data, startsAt: new Date(p.data.startsAt), endsAt: p.data.endsAt ? new Date(p.data.endsAt) : undefined, organizationId: c.get("auth").organizationId, createdBy: c.get("auth").userId }).returning();
  return c.json(event, 201);
});
collaborationRoutes.get("/approvals", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(approvals).where(eq(approvals.organizationId, c.get("auth").organizationId)).orderBy(desc(approvals.createdAt))));
collaborationRoutes.post("/approvals", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ title: z.string().min(2).max(180), description: z.string().max(5000).optional(), projectId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  if (p.data.projectId) { const [project] = await db.select().from(projects).where(and(eq(projects.id, p.data.projectId), eq(projects.organizationId, orgId))).limit(1); if (!project) return c.json({ error: "Projeto não encontrado" }, 404); }
  const [item] = await db.insert(approvals).values({ ...p.data, organizationId: orgId, requestedBy: c.get("auth").userId }).returning();
  return c.json(item, 201);
});
collaborationRoutes.patch("/approvals/:id", allowRoles("ADMIN"), async c => {
  const p = z.object({ status: z.enum(["APPROVED", "REJECTED"]), decisionNote: z.string().max(3000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(approvals).set({ status: p.data.status, decidedBy: c.get("auth").userId, decidedAt: new Date(), decisionNote: p.data.decisionNote }).where(and(eq(approvals.id, c.req.param("id")), eq(approvals.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Solicitação não encontrada" }, 404);
  return c.json(item);
});
collaborationRoutes.get("/tasks/:id/comments", allowRoles("ADMIN", "EQUIPE"), async c => {
  const taskId = c.req.param("id"), orgId = c.get("auth").organizationId;
  const [task] = await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.id, taskId), eq(tasks.organizationId, orgId))).limit(1);
  if (!task) return c.json({ error: "Tarefa não encontrada" }, 404);
  return c.json(await db.select().from(taskComments).where(and(eq(taskComments.taskId, taskId), eq(taskComments.organizationId, orgId))).orderBy(taskComments.createdAt));
});
collaborationRoutes.post("/tasks/:id/comments", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ body: z.string().min(1).max(5000) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Comentário inválido" }, 400);
  const orgId = c.get("auth").organizationId, taskId = c.req.param("id");
  const [task] = await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.id, taskId), eq(tasks.organizationId, orgId))).limit(1);
  if (!task) return c.json({ error: "Tarefa não encontrada" }, 404);
  const [comment] = await db.insert(taskComments).values({ organizationId: orgId, taskId, authorId: c.get("auth").userId, body: p.data.body }).returning();
  return c.json(comment, 201);
});
collaborationRoutes.get("/notifications", async c => c.json(await db.select().from(notifications).where(and(eq(notifications.organizationId, c.get("auth").organizationId), eq(notifications.userId, c.get("auth").userId))).orderBy(desc(notifications.createdAt))));
collaborationRoutes.patch("/notifications/:id/read", async c => {
  const [item] = await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, c.req.param("id")), eq(notifications.organizationId, c.get("auth").organizationId), eq(notifications.userId, c.get("auth").userId))).returning();
  if (!item) return c.json({ error: "Notificação não encontrada" }, 404);
  return c.json(item);
});
collaborationRoutes.get("/vault", allowRoles("ADMIN"), async c => c.json(await db.select({ id: credentialVault.id, label: credentialVault.label, username: credentialVault.username, createdAt: credentialVault.createdAt }).from(credentialVault).where(eq(credentialVault.organizationId, c.get("auth").organizationId)).orderBy(desc(credentialVault.createdAt))));
collaborationRoutes.post("/vault", allowRoles("ADMIN"), async c => {
  const p = z.object({ label: z.string().min(2).max(180), username: z.string().max(500).optional(), secret: z.string().min(1).max(10000) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const encrypted = encryptSecret(p.data.secret);
  const [item] = await db.insert(credentialVault).values({ organizationId: c.get("auth").organizationId, createdBy: c.get("auth").userId, label: p.data.label, username: p.data.username, ...encrypted }).returning({ id: credentialVault.id, label: credentialVault.label });
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "vault.secret.created", resourceType: "credential", resourceId: item.id });
  return c.json(item, 201);
});
collaborationRoutes.get("/vault/:id/reveal", allowRoles("ADMIN"), async c => {
  const [item] = await db.select().from(credentialVault).where(and(eq(credentialVault.id, c.req.param("id")), eq(credentialVault.organizationId, c.get("auth").organizationId))).limit(1);
  if (!item) return c.json({ error: "Credencial não encontrada" }, 404);
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "vault.secret.revealed", resourceType: "credential", resourceId: item.id });
  return c.json({ label: item.label, username: item.username, secret: decryptSecret(item.encryptedPayload, item.nonce, item.authTag) });
});
