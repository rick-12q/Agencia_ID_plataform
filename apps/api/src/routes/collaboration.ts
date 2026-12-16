import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import { db } from "../db/client.js";
import { approvals, calendarEvents, invitations, memberships, notifications, projects, taskComments, tasks, users, credentialVault, auditLogs, clientPortalAccess, clients, clientRequests, storedFiles } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
import { encryptSecret, decryptSecret } from "../security/crypto.js";
export const publicCollaborationRoutes = new Hono();
export const collaborationRoutes = new Hono();
publicCollaborationRoutes.post("/invitations/accept", async c => {
  const p = z.object({ token: z.string().min(32), name: z.string().min(2).max(160), password: z.string().min(12).max(128) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const tokenHash = createHash("sha256").update(p.data.token).digest("hex");
  const [invite] = await db.select().from(invitations).where(and(eq(invitations.tokenHash, tokenHash), gt(invitations.expiresAt, new Date()), isNull(invitations.acceptedAt))).limit(1);
  if (!invite) return c.json({ error: "Convite inválido ou expirado" }, 400);
  const email = invite.email.toLowerCase();
  const [existingUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let user = existingUser;
  if (user && !user.active) return c.json({ error: "Conta desativada. Procure o administrador." }, 403);
  if (!user) {
    const [createdUser] = await db.insert(users).values({ email, name: p.data.name, passwordHash: await argon2.hash(p.data.password, { type: argon2.argon2id }) }).returning();
    if (!createdUser) return c.json({ error: "Não foi possível criar o usuário" }, 500);
    user = createdUser;
  }
  const [membership] = await db.select().from(memberships).where(and(eq(memberships.userId, user.id), eq(memberships.organizationId, invite.organizationId))).limit(1);
  if (!membership) await db.insert(memberships).values({ userId: user.id, organizationId: invite.organizationId, role: invite.role });
  else if (membership.role !== invite.role) await db.update(memberships).set({ role: invite.role }).where(eq(memberships.id, membership.id));
  if (invite.clientId) {
    const [access] = await db.select({ id: clientPortalAccess.id }).from(clientPortalAccess).where(and(eq(clientPortalAccess.clientId, invite.clientId), eq(clientPortalAccess.userId, user.id))).limit(1);
    if (!access) await db.insert(clientPortalAccess).values({ organizationId: invite.organizationId, clientId: invite.clientId, userId: user.id });
  }
  await db.update(invitations).set({ acceptedAt: new Date() }).where(eq(invitations.id, invite.id));
  return c.json({ message: "Convite aceito. Faça login." });
});
collaborationRoutes.use("*", requireAuth);
collaborationRoutes.post("/invitations", allowRoles("ADMIN"), async c => {
  const p = z.object({ email: z.string().email().max(254), role: z.enum(["EQUIPE", "CLIENTE"]), clientId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const token = randomBytes(32).toString("base64url");
  if (p.data.role === "CLIENTE" && !p.data.clientId) return c.json({ error: "Selecione o cliente vinculado ao acesso" }, 400);
  if (p.data.clientId && p.data.role !== "CLIENTE") return c.json({ error: "Acesso de cliente exige o papel CLIENTE" }, 400);
  if (p.data.clientId) { const [client] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.id, p.data.clientId), eq(clients.organizationId, c.get("auth").organizationId))).limit(1); if (!client) return c.json({ error: "Cliente não encontrado nesta organização" }, 404); }
  const [invite] = await db.insert(invitations).values({ organizationId: c.get("auth").organizationId, email: p.data.email.toLowerCase(), role: p.data.role, clientId: p.data.clientId, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 7 * 86400000) }).returning({ id: invitations.id, email: invitations.email, expiresAt: invitations.expiresAt });
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "invitation.created", resourceType: "invitation", resourceId: invite.id });
  return c.json({ ...invite, token, instruction: "Copie o token e envie por um canal seguro. Nenhum e-mail é enviado automaticamente." }, 201);
});

collaborationRoutes.get("/requests", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(clientRequests).where(eq(clientRequests.organizationId, c.get("auth").organizationId)).orderBy(desc(clientRequests.createdAt))));
collaborationRoutes.patch("/requests/:id", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ status: z.enum(["IN_PROGRESS", "COMPLETED", "DECLINED"]), staffResponse: z.string().max(3000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Atualização inválida" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(clientRequests).set({ status: p.data.status, staffResponse: p.data.staffResponse, respondedBy: c.get("auth").userId, respondedAt: new Date() }).where(and(eq(clientRequests.id, c.req.param("id")), eq(clientRequests.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Solicitação não encontrada" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "client.request.updated", resourceType: "client_request", resourceId: item.id });
  await db.insert(notifications).values({ organizationId: orgId, userId: item.createdBy, title: "Atualização da sua solicitação", body: item.title + " — " + p.data.status });
  return c.json(item);
});
collaborationRoutes.get("/calendar", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(calendarEvents).where(eq(calendarEvents.organizationId, c.get("auth").organizationId)).orderBy(calendarEvents.startsAt)));
collaborationRoutes.post("/calendar", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ title: z.string().min(2).max(180), description: z.string().max(5000).optional(), startsAt: z.string().datetime(), endsAt: z.string().datetime().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const [event] = await db.insert(calendarEvents).values({ ...p.data, startsAt: new Date(p.data.startsAt), endsAt: p.data.endsAt ? new Date(p.data.endsAt) : undefined, organizationId: c.get("auth").organizationId, createdBy: c.get("auth").userId }).returning();
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "calendar.event.created", resourceType: "calendar_event", resourceId: event.id });
  return c.json(event, 201);
});
collaborationRoutes.get("/approvals", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select().from(approvals).where(eq(approvals.organizationId, c.get("auth").organizationId)).orderBy(desc(approvals.createdAt))));
collaborationRoutes.post("/approvals", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ title: z.string().min(2).max(180), description: z.string().max(5000).optional(), projectId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  if (p.data.projectId) { const [project] = await db.select().from(projects).where(and(eq(projects.id, p.data.projectId), eq(projects.organizationId, orgId))).limit(1); if (!project) return c.json({ error: "Projeto não encontrado" }, 404); }
  const [item] = await db.insert(approvals).values({ ...p.data, organizationId: orgId, requestedBy: c.get("auth").userId }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "approval.created", resourceType: "approval", resourceId: item.id });
  return c.json(item, 201);
});
collaborationRoutes.patch("/approvals/:id", allowRoles("ADMIN"), async c => {
  const p = z.object({ status: z.enum(["APPROVED", "REJECTED"]), decisionNote: z.string().max(3000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Dados inválidos" }, 400);
  const orgId = c.get("auth").organizationId;
  const [item] = await db.update(approvals).set({ status: p.data.status, decidedBy: c.get("auth").userId, decidedAt: new Date(), decisionNote: p.data.decisionNote }).where(and(eq(approvals.id, c.req.param("id")), eq(approvals.organizationId, orgId))).returning();
  if (!item) return c.json({ error: "Solicitação não encontrada" }, 404);
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "approval.decided", resourceType: "approval", resourceId: item.id });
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
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "task.comment.created", resourceType: "task_comment", resourceId: comment.id });
  return c.json(comment, 201);
});
collaborationRoutes.get("/notifications", async c => c.json(await db.select().from(notifications).where(and(eq(notifications.organizationId, c.get("auth").organizationId), eq(notifications.userId, c.get("auth").userId))).orderBy(desc(notifications.createdAt))));
collaborationRoutes.patch("/notifications/:id/read", async c => {
  const [item] = await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, c.req.param("id")), eq(notifications.organizationId, c.get("auth").organizationId), eq(notifications.userId, c.get("auth").userId))).returning();
  if (!item) return c.json({ error: "Notificação não encontrada" }, 404);
  return c.json(item);
});

collaborationRoutes.get("/portal", async c => {
  const auth = c.get("auth");
  if (auth.role !== "CLIENTE") return c.json({ error: "Portal exclusivo para clientes" }, 403);
  const access = await db.select({ clientId: clientPortalAccess.clientId }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, auth.organizationId), eq(clientPortalAccess.userId, auth.userId)));
  if (!access.length) return c.json({ clients: [], projects: [], approvals: [], requests: [], files: [] });
  const ids = access.map(x => x.clientId);
  const clientRows = await db.select({ id: clients.id, name: clients.name, contactName: clients.contactName, phone: clients.phone, whatsapp: clients.whatsapp, createdAt: clients.createdAt }).from(clients).where(eq(clients.organizationId, auth.organizationId));
  const visibleClients = clientRows.filter(x => ids.includes(x.id));
  const projectRows = await db.select({ id: projects.id, clientId: projects.clientId, name: projects.name, description: projects.description, status: projects.status, createdAt: projects.createdAt }).from(projects).where(eq(projects.organizationId, auth.organizationId));
  const visibleProjects = projectRows.filter(x => x.clientId && ids.includes(x.clientId));
  const approvalRows = await db.select({ id: approvals.id, projectId: approvals.projectId, title: approvals.title, description: approvals.description, status: approvals.status, clientResponse: approvals.clientResponse, createdAt: approvals.createdAt }).from(approvals).where(eq(approvals.organizationId, auth.organizationId));
  const visibleApprovals = approvalRows.filter(x => x.projectId && visibleProjects.some(p => p.id === x.projectId));
  const fileRows = await db.select({ id: storedFiles.id, projectId: storedFiles.projectId, originalName: storedFiles.originalName, mimeType: storedFiles.mimeType, sizeBytes: storedFiles.sizeBytes, createdAt: storedFiles.createdAt }).from(storedFiles).where(eq(storedFiles.organizationId, auth.organizationId));
  const visibleFiles = fileRows.filter(x => x.projectId && visibleProjects.some(p => p.id === x.projectId));
  const requestRows = await db.select({ id: clientRequests.id, clientId: clientRequests.clientId, title: clientRequests.title, description: clientRequests.description, status: clientRequests.status, staffResponse: clientRequests.staffResponse, createdAt: clientRequests.createdAt }).from(clientRequests).where(eq(clientRequests.organizationId, auth.organizationId));
  const visibleRequests = requestRows.filter(x => ids.includes(x.clientId));
  return c.json({ clients: visibleClients, projects: visibleProjects.map(({ clientId: _clientId, ...item }) => item), approvals: visibleApprovals, requests: visibleRequests.map(({ clientId: _clientId, ...item }) => item), files: visibleFiles });
});

collaborationRoutes.post("/portal/requests", async c => {
  const auth = c.get("auth");
  if (auth.role !== "CLIENTE") return c.json({ error: "Portal exclusivo para clientes" }, 403);
  const p = z.object({ clientId: z.string().uuid(), title: z.string().min(2).max(180), description: z.string().max(5000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Solicitação inválida" }, 400);
  const [access] = await db.select({ id: clientPortalAccess.id }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, auth.organizationId), eq(clientPortalAccess.userId, auth.userId), eq(clientPortalAccess.clientId, p.data.clientId))).limit(1);
  if (!access) return c.json({ error: "Cliente fora do seu acesso" }, 403);
  const [item] = await db.insert(clientRequests).values({ organizationId: auth.organizationId, clientId: p.data.clientId, createdBy: auth.userId, title: p.data.title, description: p.data.description }).returning();
  await db.insert(auditLogs).values({ organizationId: auth.organizationId, actorUserId: auth.userId, action: "client.request.created", resourceType: "client_request", resourceId: item.id });
  return c.json(item, 201);
});
collaborationRoutes.post("/portal/approvals/:id/respond", async c => {
  const auth = c.get("auth");
  if (auth.role !== "CLIENTE") return c.json({ error: "Portal exclusivo para clientes" }, 403);
  const p = z.object({ response: z.enum(["APPROVED", "CHANGES_REQUESTED"]), message: z.string().max(3000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Resposta inválida" }, 400);
  const access = await db.select({ clientId: clientPortalAccess.clientId }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, auth.organizationId), eq(clientPortalAccess.userId, auth.userId)));
  if (!access.length) return c.json({ error: "Sem acesso a clientes" }, 403);
  const projectsForClient = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.organizationId, auth.organizationId)));
  const projectIds = projectsForClient.map(x => x.id);
  const [approval] = await db.select().from(approvals).where(and(eq(approvals.id, c.req.param("id")), eq(approvals.organizationId, auth.organizationId))).limit(1);
  if (!approval || !approval.projectId || !projectIds.includes(approval.projectId)) return c.json({ error: "Aprovação não encontrada" }, 404);
  const [project] = await db.select().from(projects).where(and(eq(projects.id, approval.projectId), eq(projects.organizationId, auth.organizationId))).limit(1);
  if (!project?.clientId || !access.some(x => x.clientId === project.clientId)) return c.json({ error: "Aprovação fora do seu acesso" }, 403);
  const [updated] = await db.update(approvals).set({ clientResponse: p.data.response + (p.data.message ? ": " + p.data.message : ""), clientRespondedAt: new Date() }).where(and(eq(approvals.id, approval.id), eq(approvals.organizationId, auth.organizationId))).returning();
  await db.insert(auditLogs).values({ organizationId: auth.organizationId, actorUserId: auth.userId, action: "approval.client_responded", resourceType: "approval", resourceId: approval.id });
  return c.json(updated);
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
