import { FastifyPluginAsync } from "fastify";
import { introspectSchema, validateMappingAgainstSchema } from "../services/schema.js";
import {
  getMappingConfig,
  saveMappingConfig,
  getGeneralSettings,
  saveGeneralSettings,
  getNewApiConnectionSummary,
  saveNewApiConnectionConfig
} from "../services/settings.js";
import { getModelCosts, saveModelCosts } from "../services/cost.js";
import { GeneralSettings, MappingConfig, ModelCostConfig, NewApiConnectionConfig } from "../types/index.js";
import { testNewApiConnection } from "../lib/newapi.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/settings/newapi-connection", { preHandler: app.authenticate }, async () => {
    return getNewApiConnectionSummary();
  });

  app.post("/api/settings/newapi-connection", { preHandler: app.authenticate }, async (request) => {
    return saveNewApiConnectionConfig(request.body as Partial<NewApiConnectionConfig>);
  });

  app.get("/api/settings/mapping", { preHandler: app.authenticate }, async () => {
    return getMappingConfig();
  });

  app.post("/api/settings/mapping", { preHandler: app.authenticate }, async (request) => {
    const payload = request.body as MappingConfig;
    const schema = await introspectSchema();
    validateMappingAgainstSchema(schema, payload);
    await saveMappingConfig(payload);
    return { ok: true };
  });

  app.get("/api/settings/model-costs", { preHandler: app.authenticate }, async () => {
    return getModelCosts();
  });

  app.post("/api/settings/model-costs", { preHandler: app.authenticate }, async (request) => {
    const payload = request.body as ModelCostConfig[];
    return saveModelCosts(payload);
  });

  app.get("/api/settings/general", { preHandler: app.authenticate }, async () => {
    return getGeneralSettings();
  });

  app.post("/api/settings/general", { preHandler: app.authenticate }, async (request) => {
    return saveGeneralSettings(request.body as Partial<GeneralSettings>);
  });

  app.post("/api/settings/test-db", { preHandler: app.authenticate }, async () => {
    const rows = await testNewApiConnection();
    return { ok: rows[0]?.ok === 1 };
  });
};

export default route;
