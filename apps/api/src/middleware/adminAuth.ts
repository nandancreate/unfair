import type { Context, Next } from "hono";
import type { Env } from "../types";

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return new Uint8Array(digest);
}

/**
 * Constant-time verification of the `x-admin-key` header against `env.ADMIN_API_KEY`.
 */
export async function adminAuth(
  c: Context<{ Bindings: Env }>,
  next: Next
) {
  const configuredKey = c.env.ADMIN_API_KEY?.trim();
  if (!configuredKey) {
    return c.json(
      { error: "Admin delete endpoint is not configured on this worker." },
      503
    );
  }

  const providedKey = c.req.header("x-admin-key")?.trim() ?? "";
  if (!providedKey) {
    return c.json({ error: "Missing x-admin-key header." }, 401);
  }

  // Hash both keys to fixed 32-byte digests so timingSafeEqual compares equal lengths
  const [expectedHash, providedHash] = await Promise.all([
    sha256Bytes(configuredKey),
    sha256Bytes(providedKey),
  ]);

  let diff = 0;
  for (let i = 0; i < expectedHash.length; i++) {
    diff |= expectedHash[i] ^ providedHash[i];
  }

  if (diff !== 0) {
    return c.json({ error: "Invalid admin key." }, 403);
  }

  await next();
}
