import { FastifyPluginAsync } from "fastify";
import { getChannelHealth } from "../services/analytics.js";
import { RangeKey } from "../types/index.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/channels/health", { preHandler: app.authenticate }, async (request) => {
    const { range = "7d" } = request.query as { range?: RangeKey };
    return getChannelHealth(range);
  });
};

export default route;
