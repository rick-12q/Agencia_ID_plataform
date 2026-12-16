import { z } from "zod";
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default("postgres://id_local:local_only_change_me@localhost:5432/id_platform"),
  CREDENTIALS_ENCRYPTION_KEY: z.string().min(32),
  APP_ORIGIN: z.string().url().default("http://localhost:5173")
});
const testOnlyKey = "test-only-key-never-use-outside-automated-tests-123456";
export const config = envSchema.parse({
  ...process.env,
  CREDENTIALS_ENCRYPTION_KEY: process.env.CREDENTIALS_ENCRYPTION_KEY ?? (process.env.NODE_ENV === "test" ? testOnlyKey : undefined)
});
if (config.CREDENTIALS_ENCRYPTION_KEY.startsWith("replace-") || (config.NODE_ENV === "production" && config.CREDENTIALS_ENCRYPTION_KEY.startsWith("local-"))) {
  throw new Error("Configure uma chave de criptografia aleatória em CREDENTIALS_ENCRYPTION_KEY.");
}
