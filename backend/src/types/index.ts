export type DbType = "mysql" | "sqlite";

export type RangeKey = "1d" | "7d" | "30d";

export type NewApiConnectionConfig = {
  dbType: DbType;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  sqlitePath?: string;
};

export type NewApiColumn = {
  name: string;
  dataType: string;
  nullable: boolean;
  key: string;
};

export type NewApiTable = {
  name: string;
  columns: NewApiColumn[];
};

export type NewApiSchema = {
  tables: NewApiTable[];
  candidates: {
    userTables: string[];
    tokenTables: string[];
    logTables: string[];
    channelTables: string[];
    orderTables: string[];
  };
};

export type MappingConfig = {
  userTable?: string;
  userIdField?: string;
  userNameField?: string;
  userBalanceField?: string;
  userCreatedAtField?: string;
  logTable?: string;
  logUserIdField?: string;
  logModelField?: string;
  logSpendField?: string;
  logTokenCountField?: string;
  logInputTokensField?: string;
  logOutputTokensField?: string;
  logCreatedAtField?: string;
  logChannelIdField?: string;
  logErrorField?: string;
  logStatusCodeField?: string;
  logSuccessField?: string;
  logResponseTimeField?: string;
  channelTable?: string;
  channelIdField?: string;
  channelNameField?: string;
  channelTypeField?: string;
};

export type GeneralSettings = {
  revenueMultiplier: number;
  costCurrency: string;
  profitRateAlertThreshold: number;
  abnormalSpendMultiplier: number;
  newUserHighSpendThreshold: number;
  channelFailureRateThreshold: number;
  modelProfitRateThreshold: number;
};

export type AlertRules = {
  enableNegativeProfitAlert: boolean;
  singleUserSpendThreshold: number;
  spendSpikeMultiplier: number;
  channelFailureRateThreshold: number;
  modelProfitRateThreshold: number;
};

export type ModelCostConfig = {
  modelName: string;
  costMode: "ratio" | "token";
  costRatio?: number | null;
  inputCostPer1m?: number | null;
  outputCostPer1m?: number | null;
  currency: string;
};

export type UsageRecord = {
  userId: string;
  modelName: string;
  revenue: number;
  tokenCount?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  createdAt: Date;
  channelId?: string | null;
  errorText?: string | null;
  statusCode?: number | null;
  successValue?: string | number | boolean | null;
  responseTimeMs?: number | null;
};
