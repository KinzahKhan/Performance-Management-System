import nodemailer, { Transporter } from "nodemailer";
import { db } from "@/db";
import { settings } from "@/db/schema";

export type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
};

const SETTINGS_KEYS = [
  "smtp_host",
  "smtp_port",
  "smtp_secure",
  "smtp_user",
  "smtp_pass",
  "smtp_from_name",
  "smtp_from_email",
] as const;

/** SMTP config precedence: DB-stored settings (control panel) > env vars. */
export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const rows = await db.select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const host = map.get("smtp_host") || process.env.SMTP_HOST;
  const port = Number(map.get("smtp_port") || process.env.SMTP_PORT || 587);
  const secure = (map.get("smtp_secure") || process.env.SMTP_SECURE) === "true";
  const user = map.get("smtp_user") || process.env.SMTP_USER;
  const pass = map.get("smtp_pass") || process.env.SMTP_PASS;
  const fromName =
    map.get("smtp_from_name") || process.env.SMTP_FROM_NAME || "Performance Management";
  const fromEmail =
    map.get("smtp_from_email") || process.env.SMTP_FROM_EMAIL || user || "";

  if (!host || !user || !pass) return null;
  return { host, port, secure, user, pass, fromName, fromEmail };
}

let cachedTransport: { key: string; transport: Transporter } | null = null;

export async function getTransport(): Promise<{
  transport: Transporter;
  config: SmtpConfig;
} | null> {
  const config = await getSmtpConfig();
  if (!config) return null;
  const key = JSON.stringify(config);
  if (cachedTransport && cachedTransport.key === key) {
    return { transport: cachedTransport.transport, config };
  }
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });
  cachedTransport = { key, transport };
  return { transport, config };
}

export { SETTINGS_KEYS };
