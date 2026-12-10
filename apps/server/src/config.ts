import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const settingsPath = fileURLToPath(new URL("../../../config/settings.json", import.meta.url));
export const settings = JSON.parse(readFileSync(settingsPath, "utf8")) as {
  timezone: string;
  mailbox: string;
  dean: { email: string };
  drive: { jobsFolderName: string; subfolders: string[]; customerToConfirmName: string };
  gmailLabels: Record<string, string>;
  homeBase: { name: string; lat: number; lng: number };
  sameDayRadiusKm: number;
};

const csv = z
  .string()
  .default("")
  .transform((s) => s.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(8080),
  APP_URL: z.string().url().default("http://localhost:8080"),
  DATABASE_URL: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  GOOGLE_BROWSER_API_KEY: z.string().default(""),
  GOOGLE_APP_ID: z.string().default(""),
  ALLOWED_EMAILS: csv,
  MAILBOX_ADDRESS: z.string().email().default(settings.mailbox),
  TOKEN_ENC_KEY: z.string().default(""),
  SESSION_SECRET: z.string().default(""),
  DEV_LOGIN_EMAIL: z.string().default(""),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const cfg = EnvSchema.parse(env);
  if (cfg.NODE_ENV === "production") {
    if (cfg.DEV_LOGIN_EMAIL) throw new Error("DEV_LOGIN_EMAIL must not be set in production");
    for (const k of ["DATABASE_URL", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "TOKEN_ENC_KEY", "SESSION_SECRET"] as const) {
      if (!cfg[k]) throw new Error(`${k} is required in production`);
    }
    if (cfg.ALLOWED_EMAILS.length === 0) throw new Error("ALLOWED_EMAILS is required in production");
  }
  return cfg;
}
