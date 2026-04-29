import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_PORT: z.coerce.number().default(4000),
  APP_HOST: z.string().default("0.0.0.0"),
  APP_JWT_SECRET: z.string().default("change-me-in-production-please"),
  APP_DATABASE_URL: z.string().default("postgresql://profit_user:profit_pass@app-db:5432/profit_guard"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),
  NEWAPI_DB_TYPE: z.enum(["mysql", "sqlite"]).default("mysql"),
  NEWAPI_DB_HOST: z.string().default("127.0.0.1"),
  NEWAPI_DB_PORT: z.coerce.number().default(3306),
  NEWAPI_DB_USER: z.string().default(""),
  NEWAPI_DB_PASSWORD: z.string().default(""),
  NEWAPI_DB_NAME: z.string().default(""),
  ADMIN_USERNAME: z.string().default("admin"),
  ADMIN_PASSWORD: z.string().default("admin123456"),
  ADMIN_PASSWORD_HASH: z.string().optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),
  COST_CURRENCY: z.string().default("CNY"),
  DEFAULT_PROFIT_RATE_ALERT_THRESHOLD: z.coerce.number().default(0),
  DEFAULT_ABNORMAL_SPEND_MULTIPLIER: z.coerce.number().default(5),
  DEFAULT_REVENUE_MULTIPLIER: z.coerce.number().default(1)
});

export const env = schema.parse(process.env);
