import fp from "fastify-plugin";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import { env } from "../config/env.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { username: string };
    user: { username: string };
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => Promise<void>;
  }
}

export default fp(async (app) => {
  await app.register(cookie);
  await app.register(jwt, {
    secret: env.APP_JWT_SECRET,
    cookie: {
      cookieName: "profit_guard_token",
      signed: false
    }
  });

  app.decorate("authenticate", async (request, reply) => {
    if (env.NODE_ENV === "development") {
      request.user = { username: env.ADMIN_USERNAME };
      return;
    }

    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ message: "未登录或登录已过期" });
    }
  });
});
