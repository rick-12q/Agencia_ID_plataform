import { Hono } from "hono";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { auditLogs, memberships, notifications, orgs, privacyRequests, users, clientPortalAccess, clients } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
export const privacyRoutes = new Hono();
privacyRoutes.use("*", requireAuth);
privacyRoutes.get("/export", async c => {
  const auth = c.get("auth");
  const [user] = await db.select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, auth.userId)).limit(1);
  const membershipRows = await db.select({ role: memberships.role, joinedAt: memberships.createdAt, organization: orgs.name }).from(memberships).innerJoin(orgs, eq(orgs.id, memberships.organizationId)).where(eq(memberships.userId, auth.userId));
  const ownNotifications = await db.select().from(notifications).where(and(eq(notifications.organizationId, auth.organizationId), eq(notifications.userId, auth.userId)));
  const ownAudit = await db.select().from(auditLogs).where(and(eq(auditLogs.organizationId, auth.organizationId), eq(auditLogs.actorUserId, auth.userId))).orderBy(desc(auditLogs.createdAt));
  const ownRequests = await db.select().from(privacyRequests).where(and(eq(privacyRequests.organizationId, auth.organizationId), eq(privacyRequests.userId, auth.userId)));
  const access = await db.select({ clientId: clientPortalAccess.clientId }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, auth.organizationId), eq(clientPortalAccess.userId, auth.userId)));
  const linkedClients = access.length ? await db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.organizationId, auth.organizationId)) : [];
  return c.json({ exportedAt: new Date().toISOString(), user, memberships: membershipRows, notifications: ownNotifications, auditEvents: ownAudit, privacyRequests: ownRequests, clientPortalAccess: linkedClients.filter(x => access.some(a => a.clientId === x.id)) });
});
privacyRoutes.post("/requests", async c => {
  const p = z.object({ requestType: z.enum(["ACCESS", "CORRECTION", "DELETION", "OTHER"]), details: z.string().max(4000).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Solicitação inválida" }, 400);
  const [request] = await db.insert(privacyRequests).values({ organizationId: c.get("auth").organizationId, userId: c.get("auth").userId, requestType: p.data.requestType, details: p.data.details }).returning();
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "privacy.request.created", resourceType: "privacy_request", resourceId: request.id });
  return c.json(request, 201);
});
privacyRoutes.get("/requests", allowRoles("ADMIN"), async c => c.json(await db.select().from(privacyRequests).where(eq(privacyRequests.organizationId, c.get("auth").organizationId)).orderBy(desc(privacyRequests.createdAt))));
privacyRoutes.patch("/requests/:id/resolve", allowRoles("ADMIN"), async c => {
  const p = z.object({ resolutionNote: z.string().trim().min(10).max(3000) }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Descreva como a solicitação foi tratada" }, 400);
  const [request] = await db.update(privacyRequests).set({ status: "RESOLVED", resolutionNote: p.data.resolutionNote, resolvedBy: c.get("auth").userId, resolvedAt: new Date() }).where(and(eq(privacyRequests.id, c.req.param("id")), eq(privacyRequests.organizationId, c.get("auth").organizationId))).returning();
  if (!request) return c.json({ error: "Solicitação não encontrada" }, 404);
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "privacy.request.resolved", resourceType: "privacy_request", resourceId: request.id });
  return c.json(request);
});
