import { FastifyPluginAsync } from "fastify";
import { getModelProfit } from "../services/analytics.js";
import { RangeKey } from "../types/index.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/models/profit", { preHandler: app.authenticate }, async (request) => {
    const { range = "7d" } = request.query as { range?: RangeKey };
    return getModelProfit(range);
  });
};

export default route;
