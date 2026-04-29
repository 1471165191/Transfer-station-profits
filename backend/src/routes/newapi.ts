import { FastifyPluginAsync } from "fastify";
import { introspectSchema } from "../services/schema.js";
import { queryNewApi } from "../lib/newapi.js";
import { escapeIdentifier } from "../utils/security.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/newapi/schema", { preHandler: app.authenticate }, async () => {
    return introspectSchema();
  });

  app.get("/api/newapi/table-preview", { preHandler: app.authenticate }, async (request) => {
    const { table } = request.query as { table?: string };
    if (!table) {
      return { rows: [] };
    }
    const schema = await introspectSchema();
    const exists = schema.tables.some((item) => item.name === table);
    if (!exists) {
      throw new Error("表不存在");
    }
    const rows = await queryNewApi<Array<Record<string, unknown>>>(`SELECT * FROM ${escapeIdentifier(table)} LIMIT 20`);
    return { rows };
  });
};

export default route;
