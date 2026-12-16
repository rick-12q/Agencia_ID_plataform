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
