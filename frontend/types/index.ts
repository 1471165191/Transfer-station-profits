export type Summary = {
  totalRequests: number;
  totalSpend: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  profitRate: number;
};

export type TrendPoint = {
  date: string;
  revenue: number;
  cost: number;
  profit: number;
  requests: number;
};
