import type { Context, Next } from "hono";
import type { Env } from "../types";

interface Bucket {
  count: number;
  resetAt: number;
}

// shortcut: isolate-local rate-limit map; resets on Worker cold start and does not share across PoPs.
const buckets = new Map<string, Bucket>();

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "127.0.0.1";
}

export async function hashIpKey(scope: string, ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${scope}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * IP-hashed sliding-window rate limiter middleware for write endpoints.
 */
export function rateLimit(
  scope: string,
  maxRequests: number,
  windowMs: number
) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const ip = extractClientIp(c.req.raw);
    const key = await hashIpKey(scope, ip);
    const now = Date.now();

    if (buckets.size > 5000) {
      for (const [bKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bKey);
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      await next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfter = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      c.header("Retry-After", String(retryAfter));
      return c.json(
        {
          error: `Rate limit exceeded (${maxRequests} requests/hour). Please try again later.`,
        },
        429
      );
    }

    existing.count += 1;
    await next();
  };
}
