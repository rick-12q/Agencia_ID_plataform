import { Hono } from "hono";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/client.js";
import { clients, projects, tasks, auditLogs } from "../db/schema.js";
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

workspaceRoutes.get("/audit", allowRoles("ADMIN"), async c => c.json(await db.select().from(auditLogs).where(eq(auditLogs.organizationId, c.get("auth").organizationId)).orderBy(desc(auditLogs.createdAt)).limit(200)));