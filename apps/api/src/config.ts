import { z } from "zod";
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default("postgres://id_local:local_only_change_me@localhost:5432/id_platform"),
  SESSION_SECRET: z.string().min(32).default("local-development-secret-change-this-32chars"),
  CREDENTIALS_ENCRYPTION_KEY: z.string().min(32).default("local-development-encryption-key-32"),
  APP_ORIGIN: z.string().url().default("http://localhost:5173")
});
export const config = envSchema.parse(process.env);
if (config.NODE_ENV === "production" && (config.SESSION_SECRET.startsWith("local-") || config.CREDENTIALS_ENCRYPTION_KEY.startsWith("local-") || config.SESSION_SECRET.startsWith("replace-") || config.CREDENTIALS_ENCRYPTION_KEY.startsWith("replace-"))) {
  throw new Error("Production requires unique secrets from environment variables.");
}