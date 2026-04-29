import { FastifyPluginAsync } from "fastify";
import { env } from "../config/env.js";
import { verifyAdminPassword } from "../utils/security.js";

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/api/auth/login", async (request, reply) => {
    const body = request.body as { username?: string; password?: string };
    if (!body.username || !body.password) {
      return reply.code(400).send({ message: "用户名和密码不能为空" });
    }
    if (body.username !== env.ADMIN_USERNAME) {
      return reply.code(401).send({ message: "账号或密码错误" });
    }

    const passed = await verifyAdminPassword(body.password);
    if (!passed) {
      return reply.code(401).send({ message: "账号或密码错误" });
    }

    const token = await reply.jwtSign({ username: body.username }, { expiresIn: "7d" });
    reply.setCookie("profit_guard_token", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/"
    });
    return { username: body.username, token };
  });

  app.post("/api/auth/logout", async (_request, reply) => {
    reply.clearCookie("profit_guard_token", { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", { preHandler: app.authenticate }, async (request) => {
    return { username: request.user.username };
  });
};

export default authRoutes;
