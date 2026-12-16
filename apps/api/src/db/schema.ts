import { pgTable, uuid, varchar, text, timestamp, boolean, pgEnum, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";
export const roleEnum = pgEnum("member_role", ["ADMIN", "EQUIPE", "CLIENTE"]);
export const orgs = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(), name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(), createdAt: timestamp("created_at").defaultNow().notNull()
});
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(), email: varchar("email", { length: 254 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(), passwordHash: text("password_hash").notNull(),
  active: boolean("active").default(true).notNull(), createdAt: timestamp("created_at").defaultNow().notNull()
});
export const memberships = pgTable("memberships", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(), role: roleEnum("role").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [uniqueIndex("membership_org_user_uq").on(t.organizationId, t.userId), index("membership_user_idx").on(t.userId)]);
export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(), tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userId: uuid("user_id").references(() => users.id).notNull(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  expiresAt: timestamp("expires_at").notNull(), createdAt: timestamp("created_at").defaultNow().notNull()
});
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  actorUserId: uuid("actor_user_id").references(() => users.id), action: varchar("action", { length: 100 }).notNull(),
  resourceType: varchar("resource_type", { length: 80 }).notNull(), resourceId: varchar("resource_id", { length: 100 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  name: varchar("name", { length: 180 }).notNull(), contactName: varchar("contact_name", { length: 160 }),
  phone: varchar("phone", { length: 30 }), whatsapp: varchar("whatsapp", { length: 30 }),
  notes: text("notes"), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("clients_org_idx").on(t.organizationId)]);
export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  clientId: uuid("client_id").references(() => clients.id), name: varchar("name", { length: 180 }).notNull(),
  description: text("description"), status: varchar("status", { length: 40 }).default("PLANEJAMENTO").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("projects_org_idx").on(t.organizationId)]);
export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  projectId: uuid("project_id").references(() => projects.id), title: varchar("title", { length: 200 }).notNull(),
  description: text("description"), status: varchar("status", { length: 30 }).default("TODO").notNull(),
  dueAt: timestamp("due_at"), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("tasks_org_idx").on(t.organizationId)]);
export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(), title: varchar("title", { length: 180 }).notNull(),
  body: text("body").notNull(), readAt: timestamp("read_at"), createdAt: timestamp("created_at").defaultNow().notNull()
});

export const invitations = pgTable("invitations", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  email: varchar("email", { length: 254 }).notNull(), role: roleEnum("role").notNull(), clientId: uuid("client_id").references(() => clients.id),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(), expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("invitations_org_idx").on(t.organizationId)]);
export const calendarEvents = pgTable("calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  title: varchar("title", { length: 180 }).notNull(), description: text("description"),
  startsAt: timestamp("starts_at").notNull(), endsAt: timestamp("ends_at"),
  createdBy: uuid("created_by").references(() => users.id), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("calendar_org_start_idx").on(t.organizationId, t.startsAt)]);
export const taskComments = pgTable("task_comments", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  taskId: uuid("task_id").references(() => tasks.id).notNull(), authorId: uuid("author_id").references(() => users.id).notNull(),
  body: text("body").notNull(), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("task_comments_org_task_idx").on(t.organizationId, t.taskId)]);
export const approvals = pgTable("approvals", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  projectId: uuid("project_id").references(() => projects.id), requestedBy: uuid("requested_by").references(() => users.id).notNull(),
  title: varchar("title", { length: 180 }).notNull(), description: text("description"), decisionNote: text("decision_note"),
  status: varchar("status", { length: 24 }).default("PENDING").notNull(), clientResponse: text("client_response"), clientRespondedAt: timestamp("client_responded_at"), decidedBy: uuid("decided_by").references(() => users.id),
  decidedAt: timestamp("decided_at"), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("approvals_org_idx").on(t.organizationId)]);
export const storedFiles = pgTable("stored_files", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id).notNull(), projectId: uuid("project_id").references(() => projects.id), originalName: varchar("original_name", { length: 255 }).notNull(),
  storageKey: varchar("storage_key", { length: 500 }).notNull(), mimeType: varchar("mime_type", { length: 120 }).notNull(),
  sizeBytes: varchar("size_bytes", { length: 30 }).notNull(), checksum: varchar("checksum", { length: 128 }),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("stored_files_org_idx").on(t.organizationId)]);
export const credentialVault = pgTable("credential_vault", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  label: varchar("label", { length: 180 }).notNull(), username: text("username"), encryptedPayload: text("encrypted_payload").notNull(),
  nonce: varchar("nonce", { length: 64 }).notNull(), authTag: varchar("auth_tag", { length: 64 }).notNull(),
  createdBy: uuid("created_by").references(() => users.id).notNull(), createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("credential_vault_org_idx").on(t.organizationId)]);
export const fileVersions = pgTable("file_versions", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  fileId: uuid("file_id").references(() => storedFiles.id).notNull(), versionNumber: varchar("version_number", { length: 30 }).notNull(),
  storageKey: varchar("storage_key", { length: 500 }).notNull(), createdBy: uuid("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("file_versions_org_file_idx").on(t.organizationId, t.fileId)]);
export const mediaComments = pgTable("media_comments", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  fileId: uuid("file_id").references(() => storedFiles.id).notNull(), authorId: uuid("author_id").references(() => users.id).notNull(),
  body: text("body").notNull(), timestampSeconds: varchar("timestamp_seconds", { length: 30 }),
  xPercent: varchar("x_percent", { length: 12 }), yPercent: varchar("y_percent", { length: 12 }),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("media_comments_org_file_idx").on(t.organizationId, t.fileId)]);

export const clientPortalAccess = pgTable("client_portal_access", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  clientId: uuid("client_id").references(() => clients.id).notNull(), userId: uuid("user_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [uniqueIndex("client_portal_client_user_uq").on(t.clientId, t.userId), index("client_portal_user_idx").on(t.organizationId, t.userId)]);

export const privacyRequests = pgTable("privacy_requests", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(), requestType: varchar("request_type", { length: 32 }).notNull(),
  details: text("details"), resolutionNote: text("resolution_note"), status: varchar("status", { length: 24 }).default("OPEN").notNull(),
  resolvedBy: uuid("resolved_by").references(() => users.id), resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("privacy_requests_org_idx").on(t.organizationId), index("privacy_requests_user_idx").on(t.userId)]);

export const clientRequests = pgTable("client_requests", {
  id: uuid("id").defaultRandom().primaryKey(), organizationId: uuid("organization_id").references(() => orgs.id).notNull(),
  clientId: uuid("client_id").references(() => clients.id).notNull(), createdBy: uuid("created_by").references(() => users.id).notNull(),
  title: varchar("title", { length: 180 }).notNull(), description: text("description"),
  status: varchar("status", { length: 24 }).default("OPEN").notNull(), staffResponse: text("staff_response"),
  respondedBy: uuid("responded_by").references(() => users.id), respondedAt: timestamp("responded_at"),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, t => [index("client_requests_org_idx").on(t.organizationId), index("client_requests_client_idx").on(t.clientId)]);
