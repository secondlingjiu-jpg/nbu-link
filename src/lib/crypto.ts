import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

const PREFIX = "enc:v1:";

function getSecret(): string {
  return (
    process.env.DATA_ENCRYPTION_KEY || "nbu-link-local-dev-key-change-in-production"
  );
}

function getKey(): Buffer {
  return createHash("sha256").update(getSecret()).digest();
}

/** Deterministic HMAC lookup hash for encrypted unique fields (e.g. login contactAccount). */
export function hashLookupKey(plain: string): string {
  return createHmac("sha256", getKey())
    .update(plain.trim().toLowerCase())
    .digest("hex");
}

export function encryptField(plain: string): string {
  if (!plain) return "";
  if (plain.startsWith(PREFIX)) return plain;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptField(value: string): string {
  if (!value) return "";
  if (!value.startsWith(PREFIX)) return value;

  try {
    const body = value.slice(PREFIX.length);
    const [ivB64, tagB64, dataB64] = body.split(".");
    if (!ivB64 || !tagB64 || !dataB64) return "";
    const decipher = createDecipheriv(
      "aes-256-gcm",
      getKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}
