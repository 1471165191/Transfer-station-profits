type AnomalyInput = {
  profit: number;
  requestsToday: number;
  avgRequestsToday: number;
  spendToday: number;
  avgDailySpend7d: number;
  multiplier: number;
  userCreatedAt?: Date | null;
  newUserSpendThreshold: number;
};

export type ChannelAnomalyInput = {
  failureRate: number;
  threshold: number;
};

export function detectUserAnomalies(input: AnomalyInput) {
  const tags: string[] = [];

  if (input.profit < 0) {
    tags.push("profit_negative");
  }

  if (input.avgRequestsToday > 0 && input.requestsToday > input.avgRequestsToday * input.multiplier) {
    tags.push("high_frequency");
  }

  if (input.avgDailySpend7d > 0 && input.spendToday > input.avgDailySpend7d * input.multiplier) {
    tags.push("spend_spike");
  }

  if (
    input.userCreatedAt &&
    Date.now() - input.userCreatedAt.getTime() <= 24 * 60 * 60 * 1000 &&
    input.spendToday > input.newUserSpendThreshold
  ) {
    tags.push("new_user_high_spend");
  }

  return tags;
}

export function isChannelUnhealthy(input: ChannelAnomalyInput) {
  return input.failureRate > input.threshold;
}
