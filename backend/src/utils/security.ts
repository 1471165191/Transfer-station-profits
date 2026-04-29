import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";

const IDENTIFIER_RE = /^[A-Za-z0-9_]+$/;

export function escapeIdentifier(identifier: string) {
  if (!IDENTIFIER_RE.test(identifier)) {
    throw new Error(`非法标识符: ${identifier}`);
  }
  return `\`${identifier}\``;
}

export async function verifyAdminPassword(input: string) {
  if (env.ADMIN_PASSWORD_HASH) {
    return bcrypt.compare(input, env.ADMIN_PASSWORD_HASH);
  }
  return input === env.ADMIN_PASSWORD;
}

function getCipherKey() {
  return crypto.createHash("sha256").update(env.APP_JWT_SECRET).digest();
}

export function encryptSecret(value: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload?: string | null) {
  if (!payload) {
    return "";
  }

  const [ivHex, tagHex, encryptedHex] = payload.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getCipherKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedHex, "hex")), decipher.final()]);
  return decrypted.toString("utf8");
}
