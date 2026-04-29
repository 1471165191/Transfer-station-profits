import { prisma } from "../lib/prisma.js";
import { ModelCostConfig, UsageRecord } from "../types/index.js";

export async function getModelCosts(): Promise<ModelCostConfig[]> {
  const rows = await prisma.modelCost.findMany({ orderBy: { modelName: "asc" } });
  return rows.map((row) => ({
    modelName: row.modelName,
    costMode: row.costMode as "ratio" | "token",
    costRatio: row.costRatio ? Number(row.costRatio) : null,
    inputCostPer1m: row.inputCostPer1m ? Number(row.inputCostPer1m) : null,
    outputCostPer1m: row.outputCostPer1m ? Number(row.outputCostPer1m) : null,
    currency: row.currency
  }));
}

export async function saveModelCosts(items: ModelCostConfig[]) {
  await prisma.$transaction([
    prisma.modelCost.deleteMany({}),
    ...items.map((item) =>
      prisma.modelCost.create({
        data: {
          modelName: item.modelName,
          costMode: item.costMode,
          costRatio: item.costRatio ?? undefined,
          inputCostPer1m: item.inputCostPer1m ?? undefined,
          outputCostPer1m: item.outputCostPer1m ?? undefined,
          currency: item.currency
        }
      })
    )
  ]);
  return getModelCosts();
}

export function calculateCost(record: UsageRecord, configMap: Map<string, ModelCostConfig>) {
  const costConfig = configMap.get(record.modelName);
  if (!costConfig) {
    return 0;
  }

  if (
    costConfig.costMode === "token" &&
    record.inputTokens != null &&
    record.outputTokens != null &&
    costConfig.inputCostPer1m != null &&
    costConfig.outputCostPer1m != null
  ) {
    return (record.inputTokens / 1_000_000) * costConfig.inputCostPer1m + (record.outputTokens / 1_000_000) * costConfig.outputCostPer1m;
  }

  return record.revenue * (costConfig.costRatio ?? 0);
}
