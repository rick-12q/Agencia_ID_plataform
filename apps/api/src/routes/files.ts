import { Hono } from "hono";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, basename } from "node:path";
import { db } from "../db/client.js";
import { fileVersions, mediaComments, storedFiles, auditLogs, projects, clientPortalAccess } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { allowRoles } from "../middleware/permissions.js";
const root = join(process.cwd(), "storage", "uploads");
const maxBytes = 15 * 1024 * 1024;
const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf", "video/mp4", "video/webm"]);
function matchesFileSignature(type: string, bytes: Buffer) {
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/webp") return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (type === "application/pdf") return bytes.toString("ascii", 0, 5) === "%PDF-";
  if (type === "video/mp4") return bytes.toString("ascii", 4, 8) === "ftyp";
  if (type === "video/webm") return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}
export const fileRoutes = new Hono();
fileRoutes.use("*", requireAuth);
fileRoutes.get("/", allowRoles("ADMIN", "EQUIPE"), async c => c.json(await db.select({ id: storedFiles.id, projectId: storedFiles.projectId, originalName: storedFiles.originalName, mimeType: storedFiles.mimeType, sizeBytes: storedFiles.sizeBytes, createdAt: storedFiles.createdAt }).from(storedFiles).where(eq(storedFiles.organizationId, c.get("auth").organizationId)).orderBy(desc(storedFiles.createdAt))));
fileRoutes.post("/", allowRoles("ADMIN", "EQUIPE"), async c => {
  const form = await c.req.formData();
  const file = form.get("file");
  const rawProjectId = form.get("projectId");
  const projectId = typeof rawProjectId === "string" && rawProjectId ? rawProjectId : undefined;
  if (!(file instanceof File)) return c.json({ error: "Arquivo obrigatório" }, 400);
  if (file.size < 1 || file.size > maxBytes) return c.json({ error: "O arquivo deve ter até 15 MB" }, 413);
  if (!allowed.has(file.type)) return c.json({ error: "Tipo de arquivo não permitido" }, 415);
  const orgId = c.get("auth").organizationId;
  if (projectId) { const valid = z.string().uuid().safeParse(projectId); if (!valid.success) return c.json({ error: "Projeto inválido" }, 400); const [project] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, projectId), eq(projects.organizationId, orgId))).limit(1); if (!project) return c.json({ error: "Projeto não encontrado nesta organização" }, 404); }
  const id = randomUUID(), key = orgId + "/" + id;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) return c.json({ error: "O conteúdo do arquivo não corresponde ao tipo declarado" }, 415);
  await mkdir(join(root, c.get("auth").organizationId), { recursive: true });
  await writeFile(join(root, key), bytes, { flag: "wx" });
  const [item] = await db.insert(storedFiles).values({ organizationId: orgId, uploadedBy: c.get("auth").userId, projectId, originalName: basename(file.name).slice(0,255), storageKey: key, mimeType: file.type, sizeBytes: String(file.size), checksum: createHash("sha256").update(bytes).digest("hex") }).returning();
  await db.insert(auditLogs).values({ organizationId: c.get("auth").organizationId, actorUserId: c.get("auth").userId, action: "file.uploaded", resourceType: "file", resourceId: item.id });
  return c.json(item, 201);
});
fileRoutes.get("/:id/versions", allowRoles("ADMIN", "EQUIPE"), async c => {
  const orgId = c.get("auth").organizationId, id = c.req.param("id");
  const [file] = await db.select({ id: storedFiles.id }).from(storedFiles).where(and(eq(storedFiles.id, id), eq(storedFiles.organizationId, orgId))).limit(1);
  if (!file) return c.json({ error: "Arquivo não encontrado" }, 404);
  return c.json(await db.select({ id: fileVersions.id, versionNumber: fileVersions.versionNumber, createdAt: fileVersions.createdAt }).from(fileVersions).where(and(eq(fileVersions.fileId, id), eq(fileVersions.organizationId, orgId))).orderBy(desc(fileVersions.createdAt)));
});
fileRoutes.get("/:id/versions/:versionId/download", allowRoles("ADMIN", "EQUIPE"), async c => {
  const orgId = c.get("auth").organizationId, fileId = c.req.param("id");
  const [version] = await db.select().from(fileVersions).where(and(eq(fileVersions.id, c.req.param("versionId")), eq(fileVersions.fileId, fileId), eq(fileVersions.organizationId, orgId))).limit(1);
  if (!version) return c.json({ error: "Versão não encontrada" }, 404);
  try { const bytes = await readFile(join(root, version.storageKey)); c.header("Content-Type", "application/octet-stream"); c.header("Content-Disposition", "attachment; filename=\"version-" + version.versionNumber + "\""); c.header("X-Content-Type-Options", "nosniff"); return c.body(bytes as unknown as BodyInit); } catch { return c.json({ error: "Arquivo indisponível" }, 404); }
});

fileRoutes.get("/:id/portal-download", async c => {
  const auth = c.get("auth");
  if (auth.role !== "CLIENTE") return c.json({ error: "Rota exclusiva para clientes" }, 403);
  const [item] = await db.select().from(storedFiles).where(and(eq(storedFiles.id, c.req.param("id")), eq(storedFiles.organizationId, auth.organizationId))).limit(1);
  if (!item?.projectId) return c.json({ error: "Arquivo não encontrado" }, 404);
  const [project] = await db.select({ clientId: projects.clientId }).from(projects).where(and(eq(projects.id, item.projectId), eq(projects.organizationId, auth.organizationId))).limit(1);
  if (!project?.clientId) return c.json({ error: "Arquivo não compartilhado com cliente" }, 403);
  const [access] = await db.select({ id: clientPortalAccess.id }).from(clientPortalAccess).where(and(eq(clientPortalAccess.organizationId, auth.organizationId), eq(clientPortalAccess.userId, auth.userId), eq(clientPortalAccess.clientId, project.clientId))).limit(1);
  if (!access) return c.json({ error: "Acesso negado" }, 403);
  try { const bytes = await readFile(join(root, item.storageKey)); c.header("Content-Type", item.mimeType); c.header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(item.originalName)}`); c.header("X-Content-Type-Options", "nosniff"); return c.body(bytes as unknown as BodyInit); } catch { return c.json({ error: "Arquivo indisponível" }, 404); }
});
fileRoutes.get("/:id/download", allowRoles("ADMIN", "EQUIPE"), async c => {
  const [item] = await db.select().from(storedFiles).where(and(eq(storedFiles.id, c.req.param("id")), eq(storedFiles.organizationId, c.get("auth").organizationId))).limit(1);
  if (!item) return c.json({ error: "Arquivo não encontrado" }, 404);
  try { const bytes = await readFile(join(root, item.storageKey)); c.header("Content-Type", item.mimeType); c.header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(item.originalName)}`); c.header("X-Content-Type-Options", "nosniff"); return c.body(bytes as unknown as BodyInit); } catch { return c.json({ error: "Arquivo indisponível" }, 404); }
});
fileRoutes.post("/:id/versions", allowRoles("ADMIN", "EQUIPE"), async c => {
  const form = await c.req.formData(), file = form.get("file");
  if (!(file instanceof File) || file.size < 1 || file.size > maxBytes || !allowed.has(file.type)) return c.json({ error: "Arquivo inválido ou acima de 15 MB" }, 400);
  const orgId = c.get("auth").organizationId;
  const [original] = await db.select().from(storedFiles).where(and(eq(storedFiles.id, c.req.param("id")), eq(storedFiles.organizationId, orgId))).limit(1);
  if (!original) return c.json({ error: "Arquivo não encontrado" }, 404);
  const id = randomUUID(), key = orgId + "/" + id, bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) return c.json({ error: "O conteúdo do arquivo não corresponde ao tipo declarado" }, 415);
  await mkdir(join(root, orgId), { recursive: true });
  await writeFile(join(root, key), bytes, { flag: "wx" });
  const existing = await db.select().from(fileVersions).where(and(eq(fileVersions.fileId, original.id), eq(fileVersions.organizationId, orgId)));
  const [version] = await db.insert(fileVersions).values({ organizationId: orgId, fileId: original.id, versionNumber: String(existing.length + 2), storageKey: key, createdBy: c.get("auth").userId }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "file.version.created", resourceType: "file_version", resourceId: version.id });
  return c.json(version, 201);
});
fileRoutes.get("/:id/comments", allowRoles("ADMIN", "EQUIPE"), async c => {
  const orgId = c.get("auth").organizationId, id = c.req.param("id");
  const [file] = await db.select({ id: storedFiles.id }).from(storedFiles).where(and(eq(storedFiles.id, id), eq(storedFiles.organizationId, orgId))).limit(1);
  if (!file) return c.json({ error: "Arquivo não encontrado" }, 404);
  return c.json(await db.select().from(mediaComments).where(and(eq(mediaComments.fileId, id), eq(mediaComments.organizationId, orgId))).orderBy(mediaComments.createdAt));
});
fileRoutes.post("/:id/comments", allowRoles("ADMIN", "EQUIPE"), async c => {
  const p = z.object({ body: z.string().trim().min(1).max(5000), timestampSeconds: z.coerce.number().min(0).optional(), xPercent: z.coerce.number().min(0).max(100).optional(), yPercent: z.coerce.number().min(0).max(100).optional() }).safeParse(await c.req.json().catch(() => null));
  if (!p.success) return c.json({ error: "Comentário ou posição inválida" }, 400);
  const orgId = c.get("auth").organizationId, id = c.req.param("id");
  const [file] = await db.select({ id: storedFiles.id }).from(storedFiles).where(and(eq(storedFiles.id, id), eq(storedFiles.organizationId, orgId))).limit(1);
  if (!file) return c.json({ error: "Arquivo não encontrado" }, 404);
  const [comment] = await db.insert(mediaComments).values({ organizationId: orgId, fileId: id, authorId: c.get("auth").userId, body: p.data.body, timestampSeconds: p.data.timestampSeconds === undefined ? undefined : String(p.data.timestampSeconds), xPercent: p.data.xPercent === undefined ? undefined : String(p.data.xPercent), yPercent: p.data.yPercent === undefined ? undefined : String(p.data.yPercent) }).returning();
  await db.insert(auditLogs).values({ organizationId: orgId, actorUserId: c.get("auth").userId, action: "media.comment.created", resourceType: "media_comment", resourceId: comment.id });
  return c.json(comment, 201);
});
