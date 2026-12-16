import { Hono } from "hono";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/client.js";
import argon2 from "argon2";
import { clients, projects, tasks, auditLogs, memberships, users, notifications, sessions, clientPortalAccess } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
export const workspaceRoutes = new Hono();
workspaceRoutes.use("*", requireAuth);
workspaceRoutes.get("/me", c => c.json(c.get("auth")));
workspaceRoutes.get("/clients", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(clients).where(eq(clients.organizationId, c.get("auth").organizationId)).orderBy(desc(clients.createdAt))));
workspaceRoutes.post("/clients", allowRoles("ADMIN", "EQUIPE"), async c => {
  const parsed = z.object({ name: z.string().min(2).max(180), contactName: z.string().max(160).optional(), phone: z.string().max(30).optional(), whatsapp: z.string().max(30).optional(), notes: z.string().max(5000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
  const orgId = c.get("auth").organizationId;
  const [client] = await db.insert(clients).values({ ...parsed.data, organizationId: orgId }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "client.created", resourceType: "client", resourceId: client.id });
  return c.json(client, 201);
});
workspaceRoutes.get("/projects", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(projects).where(eq(projects.organizationId, c.get("auth").organizationId)).orderBy(desc(projects.createdAt))));
workspaceRoutes.post("/projects", allowRoles("ADMIN", "EQUIPE"), async c => {
  const parsed = z.object({ name: z.string().min(2).max(180), description: z.string().max(5000).optional(), clientId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  if (parsed.data.clientId) {
    const [client] = await db.select().from(clients).where(and(eq(clients.id, parsed.data.clientId), eq(clients.organizationId, orgId))).limit(1);
    if (!client) return c.json({ error: "Cliente não encontrado nesta organização" }, 404);
  }
  const [project] = await db.insert(projects).values({ ...parsed.data, organizationId: orgId }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "project.created", resourceType: "project", resourceId: project.id });
  return c.json(project, 201);
});
workspaceRoutes.get("/tasks", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(tasks).where(eq(tasks.organizationId, c.get("auth").organizationId)).orderBy(desc(tasks.createdAt))));
workspaceRoutes.patch("/tasks/:id/status", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE", "BLOCKED"]) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Status inválido" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(tasks).set({ status: p.data.status }).where(and(eq(tasks.id, c.req.param("id")), eq(tasks.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Tarefa não encontrada" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "task.status.updated", resourceType: "task", resourceId: item.id });
  return c.json(item);
});
workspaceRoutes.post("/tasks", allowRoles("ADMIN", "EQUIPE"), async c => {
  const parsed = z.object({ title: z.string().min(2).max(200), description: z.string().max(5000).optional(), projectId: z.string().uuid().optional(), dueAt: z.string().datetime().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  if (parsed.data.projectId) {
    const [project] = await db.select().from(projects).where(and(eq(projects.id, parsed.data.projectId), eq(projects.organizationId, orgId))).limit(1);
    if (!project) return c.json({ error: "Projeto não encontrado nesta organização" }, 404);
  }
  const [task] = await db.insert(tasks).values({ ...parsed.data, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : undefined, organizationId: orgId }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "task.created", resourceType: "task", resourceId: task.id });
  return c.json(task, 201);
});


workspaceRoutes.patch("/clients/:id", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ name: z.string().min(2).max(180).optional(), contactName: z.string().max(160).nullable().optional(), phone: z.string().max(30).nullable().optional(), whatsapp: z.string().max(30).nullable().optional(), notes: z.string().max(5000).nullable().optional() }).strict().safeParse(await c.req.json().catch(() => null));
  if (!p.success || !Object.keys(p.data || {}).length) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(clients).set(p.data).where(and(eq(clients.id, c.req.param("id")), eq(clients.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Cliente não encontrado" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "client.updated", resourceType: "client", resourceId: item.id });
  return c.json(item);
});
workspaceRoutes.patch("/projects/:id", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ name: z.string().min(2).max(180).optional(), description: z.string().max(5000).nullable().optional(), status: z.enum(["PLANEJAMENTO", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional() }).strict().safeParse(await c.req.json().catch(() => null));
  if (!p.success || !Object.keys(p.data || {}).length) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(projects).set(p.data).where(and(eq(projects.id, c.req.param("id")), eq(projects.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Projeto não encontrado" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "project.updated", resourceType: "project", resourceId: item.id });
  return c.json(item);
});
workspaceRoutes.get("/members", allowRoles("ADMIN"), async c => {
  const rows = await db.select({ membershipId: memberships.id, userId: users.id, name: users.name, email: users.email, role: memberships.role, active: users.active, joinedAt: memberships.createdAt }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(eq(memberships.organizationId, c.get("auth").organizationId));
  return c.json(rows);
});
workspaceRoutes.patch("/members/:id/role", allowRoles("ADMIN"), async c => {
  const p = z.object({ role: z.enum(["ADMIN", "EQUIPE", "CLIENTE"]) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Papel inválido" }, 400);
  const orgId = c.get("auth").organizationId;
  const [current] = await db.select().from(memberships).where(and(eq(memberships.id, c.req.param("id")), eq(memberships.organizationId, orgId))).limit(1);
  if (!current) return c.json({ error: "Membro não encontrado" }, 404);
  if (p.data.role === "CLIENTE") { const [portalAccess] = await db.select({ id: clientPortalAccess.id }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, orgId), eq(clientPortalAccess.userId, current.userId))).limit(1); if (!portalAccess) return c.json({ error: "Vincule o usuário a um cliente antes de atribuir o papel CLIENTE" }, 400); }
  if (current.role === "ADMIN" && p.data.role !== "ADMIN") {
    const admins = await db.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.organizationId, orgId), eq(memberships.role, "ADMIN")));
    if (admins.length <= 1) return c.json({ error: "A organização precisa manter ao menos um administrador" }, 400);
  }
  const [item] = await db.update(memberships).set({ role: p.data.role }).where(eq(memberships.id, current.id)).returning();
  if (!item) return c.json({ error: "Membro não encontrado" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "membership.role.updated", resourceType: "membership", resourceId: item.id });
  return c.json({ id: item.id, role: item.role });
});
workspaceRoutes.patch("/members/:id/password", allowRoles("ADMIN"), async c => {
  const p = z.object({ password: z.string().min(12).max(128) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "A senha deve ter entre 12 e 128 caracteres" }, 400);
  const orgId = c.get("auth").organizationId;
  const [membership] = await db.select().from(memberships).where(and(eq(memberships.id, c.req.param("id")), eq(memberships.organizationId, orgId))).limit(1);
  if (!membership) return c.json({ error: "Membro não encontrado" }, 404);
  await db.update(users).set({ passwordHash: await argon2.hash(p.data.password, { type: argon2.argon2id }) }).where(eq(users.id, membership.userId));
  await db.delete(sessions).where(eq(sessions.userId, membership.userId));
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "member.password.reset", resourceType: "membership", resourceId: membership.id });
  return c.json({ message: "Senha redefinida. Todas as sessões anteriores foram encerradas." });
});
workspaceRoutes.delete("/members/:id", allowRoles("ADMIN"), async c => {
  const [membership] = await db.select().from(memberships).where(and(eq(memberships.id, c.req.param("id")), eq(memberships.organizationId, c.get("auth").organizationId))).limit(1);
  if (!membership) return c.json({ error: "Membro não encontrado" }, 404);
  if (membership.userId === c.get("auth").userId) return c.json({ error: "Não é possível remover seu próprio acesso" }, 400);
  if (membership.role === "ADMIN") { const admins = await db.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.organizationId, c.get("auth").organizationId), eq(memberships.role, "ADMIN"))); if (admins.length <= 1) return c.json({ error: "A organização precisa manter ao menos um administrador" }, 400); }
  await db.delete(memberships).where(eq(memberships.id, membership.id));
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "membership.removed", resourceType: "membership", resourceId: membership.id });
  return c.json({ message: "Acesso removido" });
});
workspaceRoutes.post("/notifications/broadcast", allowRoles("ADMIN"), async c => {
  const p = z.object({ title: z.string().min(2).max(180), body: z.string().min(1).max(3000) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Notificação inválida" }, 400);
  const orgId = c.get("auth").organizationId;
  const memberRows = await db.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.organizationId, orgId));
  if (memberRows.length) await db.insert(notifications).values(memberRows.map(m => ({ organizationId: orgId, userId: m.userId, title: p.data.title, body: p.data.body })));
  return c.json({ sentTo: memberRows.length }, 201);
});
workspaceRoutes.get("/audit", allowRoles("ADMIN"), async c => c.json(await db.select().from(auditLogs).where(eq(auditLogs.organizationId, c.get("auth").organizationId)).orderBy(desc(auditLogs.createdAt)).limit(200)));