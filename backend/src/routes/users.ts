import { FastifyPluginAsync } from "fastify";
import { getUserProfit } from "../services/analytics.js";
import { RangeKey } from "../types/index.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/users/profit", { preHandler: app.authenticate }, async (request) => {
    const { range = "7d", sort = "profit_asc" } = request.query as { range?: RangeKey; sort?: string };
    return getUserProfit(range, sort);
  });
};

export default route;
