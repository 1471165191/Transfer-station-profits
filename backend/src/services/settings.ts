import { prisma } from "../lib/prisma.js";
import { AlertRules, GeneralSettings, MappingConfig, NewApiConnectionConfig } from "../types/index.js";
import { env } from "../config/env.js";
import { decryptSecret, encryptSecret } from "../utils/security.js";

const MAPPING_KEY = "mapping";
const GENERAL_KEY = "general";
const ALERT_RULES_KEY = "alert_rules";
const NEWAPI_CONNECTION_KEY = "newapi_connection";

export async function getMappingConfig(): Promise<MappingConfig> {
  const setting = await prisma.appSetting.findUnique({ where: { key: MAPPING_KEY } });
  return (setting?.value as MappingConfig | null) ?? {};
}

export async function saveMappingConfig(value: MappingConfig) {
  return prisma.appSetting.upsert({
    where: { key: MAPPING_KEY },
    create: { key: MAPPING_KEY, value },
    update: { value }
  });
}

export async function getGeneralSettings(): Promise<GeneralSettings> {
  const defaults: GeneralSettings = {
    revenueMultiplier: env.DEFAULT_REVENUE_MULTIPLIER,
    costCurrency: env.COST_CURRENCY,
    profitRateAlertThreshold: env.DEFAULT_PROFIT_RATE_ALERT_THRESHOLD,
    abnormalSpendMultiplier: env.DEFAULT_ABNORMAL_SPEND_MULTIPLIER,
    newUserHighSpendThreshold: 100,
    channelFailureRateThreshold: 0.2,
    modelProfitRateThreshold: 0
  };
  const setting = await prisma.appSetting.findUnique({ where: { key: GENERAL_KEY } });
  return { ...defaults, ...(setting?.value as Partial<GeneralSettings> | undefined) };
}

export async function saveGeneralSettings(value: Partial<GeneralSettings>) {
  const merged = { ...(await getGeneralSettings()), ...value };
  await prisma.appSetting.upsert({
    where: { key: GENERAL_KEY },
    create: { key: GENERAL_KEY, value: merged },
    update: { value: merged }
  });
  return merged;
}

export async function getAlertRules(): Promise<AlertRules> {
  const defaults: AlertRules = {
    enableNegativeProfitAlert: true,
    singleUserSpendThreshold: 500,
    spendSpikeMultiplier: env.DEFAULT_ABNORMAL_SPEND_MULTIPLIER,
    channelFailureRateThreshold: 0.2,
    modelProfitRateThreshold: env.DEFAULT_PROFIT_RATE_ALERT_THRESHOLD
  };
  const setting = await prisma.appSetting.findUnique({ where: { key: ALERT_RULES_KEY } });
  return { ...defaults, ...(setting?.value as Partial<AlertRules> | undefined) };
}

export async function saveAlertRules(value: Partial<AlertRules>) {
  const merged = { ...(await getAlertRules()), ...value };
  await prisma.appSetting.upsert({
    where: { key: ALERT_RULES_KEY },
    create: { key: ALERT_RULES_KEY, value: merged },
    update: { value: merged }
  });
  return merged;
}

export async function getNewApiConnectionConfig(): Promise<NewApiConnectionConfig> {
  const setting = await prisma.appSetting.findUnique({ where: { key: NEWAPI_CONNECTION_KEY } });
  const saved = (setting?.value as Record<string, unknown> | null) ?? {};
  const savedPassword = typeof saved.passwordEncrypted === "string" ? decryptSecret(saved.passwordEncrypted) : "";

  return {
    dbType: (saved.dbType as "mysql" | "sqlite" | undefined) ?? env.NEWAPI_DB_TYPE,
    host: (saved.host as string | undefined) ?? env.NEWAPI_DB_HOST,
    port: Number(saved.port ?? env.NEWAPI_DB_PORT),
    user: (saved.user as string | undefined) ?? env.NEWAPI_DB_USER,
    password: savedPassword || env.NEWAPI_DB_PASSWORD,
    database: (saved.database as string | undefined) ?? env.NEWAPI_DB_NAME,
    sqlitePath: saved.sqlitePath as string | undefined
  };
}

export async function getNewApiConnectionSummary() {
  const setting = await prisma.appSetting.findUnique({ where: { key: NEWAPI_CONNECTION_KEY } });
  const saved = (setting?.value as Record<string, unknown> | null) ?? {};
  return {
    dbType: (saved.dbType as string | undefined) ?? env.NEWAPI_DB_TYPE,
    host: (saved.host as string | undefined) ?? env.NEWAPI_DB_HOST,
    port: Number(saved.port ?? env.NEWAPI_DB_PORT),
    user: (saved.user as string | undefined) ?? env.NEWAPI_DB_USER,
    database: (saved.database as string | undefined) ?? env.NEWAPI_DB_NAME,
    sqlitePath: saved.sqlitePath as string | undefined,
    configured: Boolean(saved.host || saved.database || env.NEWAPI_DB_NAME),
    hasPassword: Boolean(saved.passwordEncrypted || env.NEWAPI_DB_PASSWORD)
  };
}

export async function saveNewApiConnectionConfig(value: Partial<NewApiConnectionConfig>) {
  const current = await getNewApiConnectionConfig();
  const next: NewApiConnectionConfig = {
    ...current,
    ...value,
    password: value.password !== undefined && value.password !== "" ? value.password : current.password
  };

  await prisma.appSetting.upsert({
    where: { key: NEWAPI_CONNECTION_KEY },
    create: {
      key: NEWAPI_CONNECTION_KEY,
      value: {
        dbType: next.dbType,
        host: next.host ?? "",
        port: next.port ?? 3306,
        user: next.user ?? "",
        database: next.database ?? "",
        sqlitePath: next.sqlitePath ?? "",
        passwordEncrypted: next.password ? encryptSecret(next.password) : ""
      }
    },
    update: {
      value: {
        dbType: next.dbType,
        host: next.host ?? "",
        port: next.port ?? 3306,
        user: next.user ?? "",
        database: next.database ?? "",
        sqlitePath: next.sqlitePath ?? "",
        passwordEncrypted: next.password ? encryptSecret(next.password) : ""
      }
    }
  });

  return getNewApiConnectionSummary();
}
