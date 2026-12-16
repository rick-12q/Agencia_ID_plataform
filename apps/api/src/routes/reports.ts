import { Hono } from "hono";
import { count, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { approvals, clients, projects, tasks, storedFiles } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
export const reportRoutes = new Hono();
reportRoutes.use("*", requireAuth, allowRoles("ADMIN", "EQUIPE"));
reportRoutes.get("/summary", async c => {
  const orgId = c.get("auth").organizationId;
  const [[clientCount], [projectCount], [taskCount], [fileCount], [approvalCount], taskStatuses] = await Promise.all([
    db.select({ value: count() }).from(clients).where(eq(clients.organizationId, orgId)),
    db.select({ value: count() }).from(projects).where(eq(projects.organizationId, orgId)),
    db.select({ value: count() }).from(tasks).where(eq(tasks.organizationId, orgId)),
    db.select({ value: count() }).from(storedFiles).where(eq(storedFiles.organizationId, orgId)),
    db.select({ value: count() }).from(approvals).where(eq(approvals.organizationId, orgId)),
    db.select({ status: tasks.status, value: count() }).from(tasks).where(eq(tasks.organizationId, orgId)).groupBy(tasks.status)
  ]);
  return c.json({ clients: clientCount?.value ?? 0, projects: projectCount?.value ?? 0, tasks: taskCount?.value ?? 0, files: fileCount?.value ?? 0, approvals: approvalCount?.value ?? 0, tasksByStatus: taskStatuses });
});
