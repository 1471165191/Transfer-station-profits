import { FastifyPluginAsync } from "fastify";
import { evaluateAlertsAndPersist, getRecentAlerts, storeDailySnapshots } from "../services/analytics.js";
import { getAlertRules, saveAlertRules } from "../services/settings.js";
import { sendTelegramMessage } from "../services/telegram.js";
import { AlertRules } from "../types/index.js";

const route: FastifyPluginAsync = async (app) => {
  app.get("/api/alerts", { preHandler: app.authenticate }, async () => {
    const [rules, events] = await Promise.all([getAlertRules(), getRecentAlerts()]);
    return { rules, events };
  });

  app.post("/api/alerts/rules", { preHandler: app.authenticate }, async (request) => {
    return saveAlertRules(request.body as Partial<AlertRules>);
  });

  app.post("/api/alerts/test-telegram", { preHandler: app.authenticate }, async () => {
    await sendTelegramMessage("NewAPI 利润与风控助手 Telegram 测试消息");
    return { ok: true };
  });

  app.post("/api/alerts/run-once", { preHandler: app.authenticate }, async () => {
    const [events, snapshot] = await Promise.all([evaluateAlertsAndPersist(), storeDailySnapshots()]);
    return { ok: true, eventCount: events.length, snapshot };
  });
};

export default route;
