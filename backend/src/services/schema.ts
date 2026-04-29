import { queryNewApi } from "../lib/newapi.js";
import { MappingConfig, NewApiSchema, NewApiTable } from "../types/index.js";
import { getNewApiConnectionConfig } from "./settings.js";

const KEYWORD_SETS = {
  userTables: ["user", "users", "account", "accounts"],
  tokenTables: ["token", "tokens", "key", "keys"],
  logTables: ["log", "logs", "quota", "usage", "consume", "request"],
  channelTables: ["channel", "channels", "provider"],
  orderTables: ["order", "orders", "payment", "topup", "redemption"]
};

function includesKeyword(name: string, keywords: string[]) {
  const lowerName = name.toLowerCase();
  return keywords.some((keyword) => lowerName.includes(keyword));
}

export async function introspectSchema(): Promise<NewApiSchema> {
  const config = await getNewApiConnectionConfig();
  const databaseName = config.database;
  if (!databaseName) {
    throw new Error("请先在设置页配置 NewAPI 数据库连接");
  }

  const tables = await queryNewApi<Array<{ TABLE_NAME: string }>>(
    `
      SELECT TABLE_NAME
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME
    `,
    [databaseName],
    config
  );

  const columns = await queryNewApi<
    Array<{
      TABLE_NAME: string;
      COLUMN_NAME: string;
      DATA_TYPE: string;
      IS_NULLABLE: "YES" | "NO";
      COLUMN_KEY: string;
    }>
  >(
    `
      SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_KEY
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME, ORDINAL_POSITION
    `,
    [databaseName],
    config
  );

  const tableMap = new Map<string, NewApiTable>();

  tables.forEach((table) => {
    tableMap.set(table.TABLE_NAME, { name: table.TABLE_NAME, columns: [] });
  });

  columns.forEach((column) => {
    tableMap.get(column.TABLE_NAME)?.columns.push({
      name: column.COLUMN_NAME,
      dataType: column.DATA_TYPE,
      nullable: column.IS_NULLABLE === "YES",
      key: column.COLUMN_KEY
    });
  });

  const tableList = [...tableMap.values()];

  return {
    tables: tableList,
    candidates: {
      userTables: tableList.filter((table) => includesKeyword(table.name, KEYWORD_SETS.userTables)).map((item) => item.name),
      tokenTables: tableList.filter((table) => includesKeyword(table.name, KEYWORD_SETS.tokenTables)).map((item) => item.name),
      logTables: tableList.filter((table) => includesKeyword(table.name, KEYWORD_SETS.logTables)).map((item) => item.name),
      channelTables: tableList.filter((table) => includesKeyword(table.name, KEYWORD_SETS.channelTables)).map((item) => item.name),
      orderTables: tableList.filter((table) => includesKeyword(table.name, KEYWORD_SETS.orderTables)).map((item) => item.name)
    }
  };
}

export function validateMappingAgainstSchema(schema: NewApiSchema, mapping: MappingConfig) {
  const tables = new Map(schema.tables.map((table) => [table.name, new Set(table.columns.map((column) => column.name))]));
  const checks: Array<[keyof MappingConfig, keyof MappingConfig]> = [
    ["userTable", "userIdField"],
    ["userTable", "userNameField"],
    ["userTable", "userBalanceField"],
    ["userTable", "userCreatedAtField"],
    ["logTable", "logUserIdField"],
    ["logTable", "logModelField"],
    ["logTable", "logSpendField"],
    ["logTable", "logTokenCountField"],
    ["logTable", "logInputTokensField"],
    ["logTable", "logOutputTokensField"],
    ["logTable", "logCreatedAtField"],
    ["logTable", "logChannelIdField"],
    ["logTable", "logErrorField"],
    ["logTable", "logStatusCodeField"],
    ["logTable", "logSuccessField"],
    ["logTable", "logResponseTimeField"],
    ["channelTable", "channelIdField"],
    ["channelTable", "channelNameField"],
    ["channelTable", "channelTypeField"]
  ];

  for (const [tableKey, fieldKey] of checks) {
    const tableName = mapping[tableKey];
    const fieldName = mapping[fieldKey];
    if (tableName && !tables.has(tableName)) {
      throw new Error(`映射表不存在: ${tableName}`);
    }
    if (tableName && fieldName && !tables.get(tableName)?.has(fieldName)) {
      throw new Error(`字段 ${fieldName} 不存在于表 ${tableName}`);
    }
  }
}
