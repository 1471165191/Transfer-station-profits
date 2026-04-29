import mysql from "mysql2/promise";
import { NewApiConnectionConfig } from "../types/index.js";
import { getNewApiConnectionConfig } from "../services/settings.js";

const poolMap = new Map<string, mysql.Pool>();

function getPoolKey(config: NewApiConnectionConfig) {
  return JSON.stringify({
    host: config.host,
    port: config.port,
    user: config.user,
    database: config.database
  });
}

export function ensureReadableNewApiConfig(config: NewApiConnectionConfig) {
  if (config.dbType !== "mysql") {
    throw new Error("当前 MVP 仅实现 MySQL 只读接入，SQLite 已预留配置位");
  }

  if (!config.host || !config.port || !config.user || !config.database) {
    throw new Error("请先在设置页完成 NewAPI 数据库连接配置");
  }
}

export function getNewApiPool(config: NewApiConnectionConfig): mysql.Pool {
  ensureReadableNewApiConfig(config);
  const key = getPoolKey(config);

  if (!poolMap.has(key)) {
    poolMap.set(
      key,
      mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        waitForConnections: true,
        connectionLimit: 10,
        namedPlaceholders: false,
        supportBigNumbers: true,
        dateStrings: false
      })
    );
  }

  const pool = poolMap.get(key);
  if (!pool) {
    throw new Error("NewAPI 连接池初始化失败");
  }

  return pool;
}

export async function queryNewApi<T>(sql: string, params: unknown[] = [], overrideConfig?: NewApiConnectionConfig) {
  const config = overrideConfig ?? (await getNewApiConnectionConfig());
  const [rows] = await getNewApiPool(config).query(sql, params);
  return rows as T;
}

export async function testNewApiConnection(overrideConfig?: NewApiConnectionConfig) {
  const config = overrideConfig ?? (await getNewApiConnectionConfig());
  ensureReadableNewApiConfig(config);
  const [rows] = await getNewApiPool(config).query("SELECT 1 AS ok");
  return rows as Array<{ ok: number }>;
}
