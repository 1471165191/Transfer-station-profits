import { FastifyPluginAsync } from "fastify";
import { getDashboardSummary, getDashboardTrends } from "../services/analytics.js";
import { RangeKey } from "../types/index.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/dashboard/summary", { preHandler: app.authenticate }, async (request) => {
    const { range = "1d" } = request.query as { range?: RangeKey };
    return getDashboardSummary(range);
  });

  app.get("/api/dashboard/trends", { preHandler: app.authenticate }, async (request) => {
    const { range = "7d" } = request.query as { range?: "7d" | "30d" };
    return getDashboardTrends(range);
  });
};

export default route;
