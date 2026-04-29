import Fastify from "fastify";
import cors from "@fastify/cors";
import cron from "node-cron";
import authPlugin from "./plugins/auth.js";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.js";
import newapiRoutes from "./routes/newapi.js";
import settingsRoutes from "./routes/settings.js";
import dashboardRoutes from "./routes/dashboard.js";
import usersRoutes from "./routes/users.js";
import modelsRoutes from "./routes/models.js";
import channelsRoutes from "./routes/channels.js";
import alertsRoutes from "./routes/alerts.js";
import { evaluateAlertsAndPersist, storeDailySnapshots } from "./services/analytics.js";

const app = Fastify({
  logger: true
});

await app.register(cors, {
  origin: env.FRONTEND_ORIGIN,
  credentials: true
});

await app.register(authPlugin);
await app.register(authRoutes);
await app.register(newapiRoutes);
await app.register(settingsRoutes);
await app.register(dashboardRoutes);
await app.register(usersRoutes);
await app.register(modelsRoutes);
await app.register(channelsRoutes);
await app.register(alertsRoutes);

app.get("/health", async () => ({ ok: true }));

cron.schedule("*/10 * * * *", async () => {
  try {
    await storeDailySnapshots();
  } catch (error) {
    app.log.error(error, "snapshot task failed");
  }
});

cron.schedule("5 0 * * *", async () => {
  try {
    await storeDailySnapshots();
    await evaluateAlertsAndPersist();
  } catch (error) {
    app.log.error(error, "daily task failed");
  }
});

app.listen({ host: env.APP_HOST, port: env.APP_PORT }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
