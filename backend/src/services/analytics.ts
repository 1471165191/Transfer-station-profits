import dayjs from "dayjs";
import { prisma } from "../lib/prisma.js";
import { queryNewApi } from "../lib/newapi.js";
import { MappingConfig, RangeKey, UsageRecord } from "../types/index.js";
import { enumerateDays, getRangeDates, getTodayRange } from "../utils/dates.js";
import { escapeIdentifier } from "../utils/security.js";
import { calculateCost, getModelCosts } from "./cost.js";
import { getAlertRules, getGeneralSettings, getMappingConfig } from "./settings.js";
import { detectUserAnomalies, isChannelUnhealthy } from "./anomaly.js";

type PreparedRecord = UsageRecord & {
  spend: number;
  cost: number;
  profit: number;
  isSuccess: boolean;
};

type SummaryResult = {
  totalRequests: number;
  totalSpend: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  profitRate: number;
};

function toNumber(value: unknown) {
  if (value == null) {
    return 0;
  }
  if (typeof value === "number") {
    return value;
  }
  return Number(value);
}

function computeSuccess(record: UsageRecord) {
  if (record.successValue != null) {
    if (typeof record.successValue === "boolean") {
      return record.successValue;
    }
    if (typeof record.successValue === "number") {
      return record.successValue > 0;
    }
    const lowered = String(record.successValue).toLowerCase();
    return !["0", "false", "failed", "error"].includes(lowered);
  }

  if (record.errorText) {
    return false;
  }

  if (record.statusCode != null) {
    return record.statusCode < 400;
  }

  return true;
}

function modelSuggestion(requests: number, profitRate: number) {
  if (profitRate < 0) {
    return "建议立即涨价或下架";
  }
  if (profitRate <= 0.1) {
    return "建议观察或小幅涨价";
  }
  if (requests >= 50 && profitRate > 0.2) {
    return "建议重点推广";
  }
  if (requests < 10 && profitRate <= 0.05) {
    return "建议隐藏或下架";
  }
  return "建议持续观察";
}

async function loadUserMeta(mapping: MappingConfig, userIds: string[]) {
  if (!mapping.userTable || !mapping.userIdField || userIds.length === 0) {
    return new Map<string, { userName?: string | null; createdAt?: Date | null }>();
  }

  const fields = [mapping.userIdField, mapping.userNameField, mapping.userCreatedAtField].filter(Boolean) as string[];
  const placeholders = userIds.map(() => "?").join(",");
  const rows = await queryNewApi<Array<Record<string, unknown>>>(
    `SELECT ${fields.map(escapeIdentifier).join(",")} FROM ${escapeIdentifier(mapping.userTable)} WHERE ${escapeIdentifier(mapping.userIdField)} IN (${placeholders})`,
    userIds
  );

  return new Map(
    rows.map((row) => [
      String(row[mapping.userIdField!]),
      {
        userName: mapping.userNameField ? String(row[mapping.userNameField] ?? "") : undefined,
        createdAt: mapping.userCreatedAtField && row[mapping.userCreatedAtField] ? new Date(String(row[mapping.userCreatedAtField])) : undefined
      }
    ])
  );
}

async function loadChannelMeta(mapping: MappingConfig, channelIds: string[]) {
  if (!mapping.channelTable || !mapping.channelIdField || channelIds.length === 0) {
    return new Map<string, { name?: string | null; type?: string | null }>();
  }

  const fields = [mapping.channelIdField, mapping.channelNameField, mapping.channelTypeField].filter(Boolean) as string[];
  const placeholders = channelIds.map(() => "?").join(",");
  const rows = await queryNewApi<Array<Record<string, unknown>>>(
    `SELECT ${fields.map(escapeIdentifier).join(",")} FROM ${escapeIdentifier(mapping.channelTable)} WHERE ${escapeIdentifier(mapping.channelIdField)} IN (${placeholders})`,
    channelIds
  );

  return new Map(
    rows.map((row) => [
      String(row[mapping.channelIdField!]),
      {
        name: mapping.channelNameField ? String(row[mapping.channelNameField] ?? "") : undefined,
        type: mapping.channelTypeField ? String(row[mapping.channelTypeField] ?? "") : undefined
      }
    ])
  );
}

async function queryUsageRecords(mapping: MappingConfig, range: RangeKey): Promise<UsageRecord[]> {
  if (!mapping.logTable || !mapping.logUserIdField || !mapping.logModelField || !mapping.logSpendField || !mapping.logCreatedAtField) {
    throw new Error("请先在设置中完成日志表映射");
  }

  const { start, end } = getRangeDates(range);
  const fieldAliases: Array<[keyof MappingConfig, string]> = [
    ["logUserIdField", "userId"],
    ["logModelField", "modelName"],
    ["logSpendField", "revenue"],
    ["logTokenCountField", "tokenCount"],
    ["logInputTokensField", "inputTokens"],
    ["logOutputTokensField", "outputTokens"],
    ["logCreatedAtField", "createdAt"],
    ["logChannelIdField", "channelId"],
    ["logErrorField", "errorText"],
    ["logStatusCodeField", "statusCode"],
    ["logSuccessField", "successValue"],
    ["logResponseTimeField", "responseTimeMs"]
  ];

  const selectList = fieldAliases
    .filter(([field]) => mapping[field])
    .map(([field, alias]) => `${escapeIdentifier(mapping[field] as string)} AS ${escapeIdentifier(alias)}`)
    .join(",");

  const rows = await queryNewApi<Array<Record<string, unknown>>>(
    `
      SELECT ${selectList}
      FROM ${escapeIdentifier(mapping.logTable)}
      WHERE ${escapeIdentifier(mapping.logCreatedAtField)} BETWEEN ? AND ?
      ORDER BY ${escapeIdentifier(mapping.logCreatedAtField)} DESC
    `,
    [start, end]
  );

  return rows.map((row) => ({
    userId: String(row.userId ?? ""),
    modelName: String(row.modelName ?? "unknown"),
    revenue: toNumber(row.revenue),
    tokenCount: row.tokenCount == null ? null : toNumber(row.tokenCount),
    inputTokens: row.inputTokens == null ? null : toNumber(row.inputTokens),
    outputTokens: row.outputTokens == null ? null : toNumber(row.outputTokens),
    createdAt: new Date(String(row.createdAt)),
    channelId: row.channelId == null ? null : String(row.channelId),
    errorText: row.errorText == null ? null : String(row.errorText),
    statusCode: row.statusCode == null ? null : toNumber(row.statusCode),
    successValue: row.successValue as string | number | boolean | null,
    responseTimeMs: row.responseTimeMs == null ? null : toNumber(row.responseTimeMs)
  }));
}

async function getPreparedData(range: RangeKey) {
  const [mapping, generalSettings, modelCosts] = await Promise.all([getMappingConfig(), getGeneralSettings(), getModelCosts()]);
  const records = await queryUsageRecords(mapping, range);
  const modelCostMap = new Map(modelCosts.map((item) => [item.modelName, item]));

  const normalized: PreparedRecord[] = records.map((record) => {
    const spend = record.revenue;
    const revenue = record.revenue * generalSettings.revenueMultiplier;
    const cost = calculateCost({ ...record, revenue }, modelCostMap);
    return {
      ...record,
      spend,
      revenue,
      cost,
      profit: revenue - cost,
      isSuccess: computeSuccess(record)
    };
  });

  return { mapping, generalSettings, records: normalized };
}

export async function getDashboardSummary(range: RangeKey): Promise<SummaryResult> {
  const { records } = await getPreparedData(range);
  const totalRequests = records.length;
  const totalSpend = records.reduce((sum, item) => sum + item.spend, 0);
  const totalRevenue = records.reduce((sum, item) => sum + item.revenue, 0);
  const totalCost = records.reduce((sum, item) => sum + item.cost, 0);
  const totalProfit = totalRevenue - totalCost;
  return {
    totalRequests,
    totalSpend,
    totalRevenue,
    totalCost,
    totalProfit,
    profitRate: totalRevenue > 0 ? totalProfit / totalRevenue : 0
  };
}

export async function getDashboardTrends(range: Extract<RangeKey, "7d" | "30d">) {
  const { records } = await getPreparedData(range);
  const buckets = new Map<string, { date: string; revenue: number; cost: number; profit: number; requests: number }>();

  enumerateDays(range).forEach((date) => {
    buckets.set(date, { date, revenue: 0, cost: 0, profit: 0, requests: 0 });
  });

  records.forEach((record) => {
    const date = dayjs(record.createdAt).format("YYYY-MM-DD");
    const bucket = buckets.get(date);
    if (bucket) {
      bucket.revenue += record.revenue;
      bucket.cost += record.cost;
      bucket.profit += record.profit;
      bucket.requests += 1;
    }
  });

  return [...buckets.values()];
}

export async function getUserProfit(range: RangeKey, sort: string) {
  const { mapping, generalSettings, records } = await getPreparedData(range);
  const today = getTodayRange();
  const byUser = new Map<string, { userId: string; requests: number; revenue: number; cost: number; profit: number; lastRequestAt?: Date; spendToday: number; requestsToday: number }>();

  records.forEach((record) => {
    const existing = byUser.get(record.userId) ?? {
      userId: record.userId,
      requests: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      spendToday: 0,
      requestsToday: 0
    };
    existing.requests += 1;
    existing.revenue += record.revenue;
    existing.cost += record.cost;
    existing.profit += record.profit;
    existing.lastRequestAt = existing.lastRequestAt && existing.lastRequestAt > record.createdAt ? existing.lastRequestAt : record.createdAt;
    if (record.createdAt >= today.start && record.createdAt <= today.end) {
      existing.spendToday += record.revenue;
      existing.requestsToday += 1;
    }
    byUser.set(record.userId, existing);
  });

  const avgRequestsToday = [...byUser.values()].reduce((sum, item) => sum + item.requestsToday, 0) / Math.max(byUser.size, 1);
  const userMeta = await loadUserMeta(mapping, [...byUser.keys()]);

  const items = [...byUser.values()].map((item) => {
    const meta = userMeta.get(item.userId);
    const avgDailySpend7d = range === "1d" ? item.revenue : item.revenue / (range === "7d" ? 7 : 30);
    const anomalyTags = detectUserAnomalies({
      profit: item.profit,
      requestsToday: item.requestsToday,
      avgRequestsToday,
      spendToday: item.spendToday,
      avgDailySpend7d,
      multiplier: generalSettings.abnormalSpendMultiplier,
      userCreatedAt: meta?.createdAt,
      newUserSpendThreshold: generalSettings.newUserHighSpendThreshold
    });

    return {
      userId: item.userId,
      userName: meta?.userName ?? "",
      requests: item.requests,
      revenue: item.revenue,
      cost: item.cost,
      profit: item.profit,
      profitRate: item.revenue > 0 ? item.profit / item.revenue : 0,
      lastRequestAt: item.lastRequestAt,
      anomalies: anomalyTags
    };
  });

  const sorters: Record<string, (a: typeof items[number], b: typeof items[number]) => number> = {
    profit_asc: (a, b) => a.profit - b.profit,
    profit_desc: (a, b) => b.profit - a.profit,
    revenue_desc: (a, b) => b.revenue - a.revenue,
    cost_desc: (a, b) => b.cost - a.cost,
    requests_desc: (a, b) => b.requests - a.requests
  };

  return items.sort(sorters[sort] ?? sorters.profit_asc);
}

export async function getModelProfit(range: RangeKey) {
  const { records } = await getPreparedData(range);
  const byModel = new Map<string, { modelName: string; requests: number; tokens: number; revenue: number; cost: number; profit: number }>();

  records.forEach((record) => {
    const existing = byModel.get(record.modelName) ?? {
      modelName: record.modelName,
      requests: 0,
      tokens: 0,
      revenue: 0,
      cost: 0,
      profit: 0
    };
    existing.requests += 1;
    existing.tokens += record.tokenCount ?? 0;
    existing.revenue += record.revenue;
    existing.cost += record.cost;
    existing.profit += record.profit;
    byModel.set(record.modelName, existing);
  });

  return [...byModel.values()].map((item) => ({
    ...item,
    profitRate: item.revenue > 0 ? item.profit / item.revenue : 0,
    suggestion: modelSuggestion(item.requests, item.revenue > 0 ? item.profit / item.revenue : 0)
  }));
}

export async function getChannelHealth(range: RangeKey) {
  const { mapping, generalSettings, records } = await getPreparedData(range);
  const valid = records.filter((record) => Boolean(record.channelId));
  const byChannel = new Map<
    string,
    { channelId: string; requests: number; successCount: number; failureCount: number; latencyTotal: number; latencyCount: number; lastError?: string | null }
  >();

  valid.forEach((record) => {
    const channelId = record.channelId as string;
    const existing = byChannel.get(channelId) ?? {
      channelId,
      requests: 0,
      successCount: 0,
      failureCount: 0,
      latencyTotal: 0,
      latencyCount: 0
    };

    existing.requests += 1;
    if (record.isSuccess) {
      existing.successCount += 1;
    } else {
      existing.failureCount += 1;
      existing.lastError = record.errorText ?? existing.lastError;
    }
    if (record.responseTimeMs != null) {
      existing.latencyTotal += record.responseTimeMs;
      existing.latencyCount += 1;
    }
    byChannel.set(channelId, existing);
  });

  const channelMeta = await loadChannelMeta(mapping, [...byChannel.keys()]);

  return [...byChannel.values()].map((item) => {
    const failureRate = item.requests > 0 ? item.failureCount / item.requests : 0;
    const unhealthy = isChannelUnhealthy({ failureRate, threshold: generalSettings.channelFailureRateThreshold });
    return {
      channelId: item.channelId,
      channelName: channelMeta.get(item.channelId)?.name ?? "",
      channelType: channelMeta.get(item.channelId)?.type ?? "",
      requests: item.requests,
      successCount: item.successCount,
      failureCount: item.failureCount,
      failureRate,
      avgLatencyMs: item.latencyCount > 0 ? item.latencyTotal / item.latencyCount : null,
      lastError: item.lastError ?? null,
      healthStatus: unhealthy ? (failureRate > generalSettings.channelFailureRateThreshold * 1.5 ? "异常" : "警告") : "正常"
    };
  });
}

export async function storeDailySnapshots() {
  const mapping = await getMappingConfig();
  if (!mapping.logTable) {
    return { skipped: true, reason: "未配置表映射" };
  }

  const [users, models, channels] = await Promise.all([getUserProfit("1d", "revenue_desc"), getModelProfit("1d"), getChannelHealth("1d")]);
  const date = dayjs().startOf("day").toDate();

  await prisma.$transaction([
    prisma.dailyUserMetric.deleteMany({ where: { date } }),
    prisma.dailyModelMetric.deleteMany({ where: { date } }),
    prisma.dailyChannelMetric.deleteMany({ where: { date } }),
    ...users.map((item) =>
      prisma.dailyUserMetric.create({
        data: {
          date,
          userId: item.userId,
          userName: item.userName,
          requests: item.requests,
          revenue: item.revenue,
          cost: item.cost,
          profit: item.profit,
          lastRequestAt: item.lastRequestAt ?? undefined
        }
      })
    ),
    ...models.map((item) =>
      prisma.dailyModelMetric.create({
        data: {
          date,
          modelName: item.modelName,
          requests: item.requests,
          tokens: item.tokens,
          revenue: item.revenue,
          cost: item.cost,
          profit: item.profit
        }
      })
    ),
    ...channels.map((item) =>
      prisma.dailyChannelMetric.create({
        data: {
          date,
          channelId: item.channelId,
          channelName: item.channelName,
          channelType: item.channelType,
          requests: item.requests,
          successCount: item.successCount,
          failureCount: item.failureCount,
          failureRate: item.failureRate,
          avgLatencyMs: item.avgLatencyMs ?? undefined,
          lastError: item.lastError ?? undefined
        }
      })
    )
  ]);

  return { skipped: false, users: users.length, models: models.length, channels: channels.length };
}

export async function getRecentAlerts() {
  return prisma.alertEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: 100
  });
}

export async function evaluateAlertsAndPersist() {
  const [userItems, modelItems, channelItems, rules] = await Promise.all([
    getUserProfit("1d", "profit_asc"),
    getModelProfit("1d"),
    getChannelHealth("1d"),
    getAlertRules()
  ]);

  const events: Array<{ type: string; level: string; title: string; message: string; entityType?: string; entityId?: string; payload?: object }> = [];

  userItems.forEach((item) => {
    if (rules.enableNegativeProfitAlert && item.profit < 0) {
      events.push({
        type: "profit_negative",
        level: "warning",
        title: `亏损用户：${item.userName || item.userId}`,
        message: `用户今日毛利为 ${item.profit.toFixed(2)}`,
        entityType: "user",
        entityId: item.userId,
        payload: item
      });
    }
    if (item.revenue > rules.singleUserSpendThreshold) {
      events.push({
        type: "single_user_spend",
        level: "warning",
        title: `用户高消耗：${item.userName || item.userId}`,
        message: `用户今日消耗达到 ${item.revenue.toFixed(2)}`,
        entityType: "user",
        entityId: item.userId,
        payload: item
      });
    }
  });

  modelItems.forEach((item) => {
    if (item.profitRate < rules.modelProfitRateThreshold) {
      events.push({
        type: "model_low_profit",
        level: "warning",
        title: `模型毛利率偏低：${item.modelName}`,
        message: `当前毛利率 ${(item.profitRate * 100).toFixed(2)}%`,
        entityType: "model",
        entityId: item.modelName,
        payload: item
      });
    }
  });

  channelItems.forEach((item) => {
    if (item.failureRate > rules.channelFailureRateThreshold) {
      events.push({
        type: "channel_unhealthy",
        level: "critical",
        title: `渠道失败率过高：${item.channelName || item.channelId}`,
        message: `当前失败率 ${(item.failureRate * 100).toFixed(2)}%`,
        entityType: "channel",
        entityId: item.channelId,
        payload: item
      });
    }
  });

  if (events.length > 0) {
    await prisma.alertEvent.createMany({
      data: events.map((event) => ({
        type: event.type,
        level: event.level,
        title: event.title,
        message: event.message,
        entityType: event.entityType,
        entityId: event.entityId,
        payload: event.payload
      }))
    });
  }

  return events;
}
