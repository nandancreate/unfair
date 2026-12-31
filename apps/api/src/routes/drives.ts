import { Hono, type Context } from "hono";
import {
  CATEGORIES,
  CreateDriveSchema,
  ReactionDeltaSchema,
  STATUSES,
  normalizeCompanyName,
  type Drive,
} from "@pc2027/shared";
import { rateLimit, extractClientIp, hashIpKey } from "../middleware/rateLimit";
import { adminAuth } from "../middleware/adminAuth";
import { verifyTurnstileToken } from "../middleware/turnstile";
import type { D1DriveRow, Env } from "../types";

const ONE_HOUR_MS = 60 * 60 * 1000;
const DRIVE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

function mapRowToDrive(row: D1DriveRow): Drive {
  return {
    id: row.id,
    company: row.company,
    title: row.title,
    date: row.date,
    deadline: row.deadline ?? "",
    category: row.category,
    status: row.status,
    ctc: row.ctc ?? "",
    eligibility: row.eligibility ?? "",
    link: row.link ?? "",
    notes: row.notes ?? "",
    verifications: row.verifications,
    flags: row.flags,
    created_at: row.created_at,
  };
}

function getEdgeCache(): Cache | null {
  try {
    if (typeof caches !== "undefined" && "default" in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // Ignore when running outside Workers edge cache
  }
  return null;
}

async function purgeDefaultDrivesCache(requestUrl: string): Promise<void> {
  const edgeCache = getEdgeCache();
  if (!edgeCache) return;
  try {
    const baseUrl = new URL(requestUrl);
    baseUrl.search = "";
    await edgeCache.delete(new Request(baseUrl.toString(), { method: "GET" }));
  } catch {
    // Best-effort purge
  }
}

export const drivesRouter = new Hono<{ Bindings: Env }>();

drivesRouter.get("/", async (c) => {
  const url = new URL(c.req.url);
  const isDefaultQuery = url.search === "";
  const edgeCache = getEdgeCache();

  if (edgeCache && isDefaultQuery) {
    const cached = await edgeCache.match(c.req.raw);
    if (cached) return cached;
  }

  const monthParam = url.searchParams.get("month");
  const categoryParam = url.searchParams.get("category");
  const statusParam = url.searchParams.get("status");
  const queryParam = url.searchParams.get("q")?.trim();
  const limitRaw = Number(url.searchParams.get("limit") ?? "200");
  const offsetRaw = Number(url.searchParams.get("offset") ?? "0");

  const limit = Number.isFinite(limitRaw)
    ? Math.min(200, Math.max(1, Math.trunc(limitRaw)))
    : 200;
  const offset = Number.isFinite(offsetRaw)
    ? Math.max(0, Math.trunc(offsetRaw))
    : 0;

  const conditions: string[] = ["is_hidden = 0"];
  const bindings: unknown[] = [];

  if (monthParam !== null && monthParam !== "") {
    const monthNum = Number(monthParam);
    if (Number.isInteger(monthNum) && monthNum >= 0 && monthNum <= 11) {
      const mm = String(monthNum + 1).padStart(2, "0");
      conditions.push("date LIKE ?");
      bindings.push(`2027-${mm}-%`);
    }
  }

  if (
    categoryParam &&
    (CATEGORIES as readonly string[]).includes(categoryParam)
  ) {
    conditions.push("category = ?");
    bindings.push(categoryParam);
  }

  if (statusParam && (STATUSES as readonly string[]).includes(statusParam)) {
    conditions.push("status = ?");
    bindings.push(statusParam);
  }

  if (queryParam) {
    const escaped = queryParam
      .toLowerCase()
      .replace(/\\/g, "\\\\")
      .replace(/%/g, "\\%")
      .replace(/_/g, "\\_");
    const like = `%${escaped}%`;
    conditions.push(
      "(lower(company) LIKE ? ESCAPE '\\' OR lower(title) LIKE ? ESCAPE '\\' OR lower(ctc) LIKE ? ESCAPE '\\' OR lower(eligibility) LIKE ? ESCAPE '\\' OR lower(notes) LIKE ? ESCAPE '\\')"
    );
    bindings.push(like, like, like, like, like);
  }

  const sql = `
    SELECT id, company, company_normalized, title, date, deadline, category, status,
           ctc, eligibility, link, notes, verifications, flags, is_hidden, created_at
    FROM drives
    WHERE ${conditions.join(" AND ")}
    ORDER BY date ASC, verifications DESC
    LIMIT ? OFFSET ?
  `;

  bindings.push(limit, offset);

  const result = await c.env.DB.prepare(sql)
    .bind(...bindings)
    .all<D1DriveRow>();

  const drives = (result.results ?? []).map(mapRowToDrive);

  const response = c.json(
    { drives, hasMore: drives.length === limit },
    200,
    {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    }
  );

  if (edgeCache && isDefaultQuery) {
    c.executionCtx.waitUntil(edgeCache.put(c.req.raw, response.clone()));
  }

  return response;
});

drivesRouter.post("/", rateLimit("create-drive", 5, ONE_HOUR_MS), async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON payload." }, 400);
  }

  const parsed = CreateDriveSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? "Validation failed.",
        issues: parsed.error.issues,
      },
      400
    );
  }

  const ip = extractClientIp(c.req.raw);
  const { turnstileToken, ...input } = parsed.data;
  const turnstile = await verifyTurnstileToken(
    turnstileToken,
    c.env.TURNSTILE_SECRET_KEY,
    ip,
    c.env.ALLOW_DEV_TURNSTILE_BYPASS,
    c.env.TURNSTILE_EXPECTED_HOSTNAME
  );
  if (!turnstile.ok) {
    return c.json({ error: turnstile.error }, 403);
  }

  const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const id = `drv-${Date.now()}-${randomHex}`;
  const companyNorm = normalizeCompanyName(input.company);

  const inserted = await c.env.DB.prepare(
    `
    INSERT INTO drives (
      id, company, company_normalized, title, date, deadline,
      category, status, ctc, eligibility, link, notes,
      verifications, flags, is_hidden
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)
    RETURNING id, company, company_normalized, title, date, deadline,
              category, status, ctc, eligibility, link, notes,
              verifications, flags, is_hidden, created_at
    `
  )
    .bind(
      id,
      input.company,
      companyNorm,
      input.title,
      input.date,
      input.deadline,
      input.category,
      input.status,
      input.ctc,
      input.eligibility,
      input.link,
      input.notes
    )
    .first<D1DriveRow>();

  if (!inserted) {
    return c.json({ error: "Failed to publish drive." }, 500);
  }

  await purgeDefaultDrivesCache(c.req.url);

  return c.json({ drive: mapRowToDrive(inserted) }, 201);
});

async function handleReaction(
  c: Context<{ Bindings: Env }>,
  kind: "verify" | "flag"
) {
  const id = c.req.param("id") ?? "";
  if (!DRIVE_ID_PATTERN.test(id)) {
    return c.json({ error: "Invalid drive ID." }, 400);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON payload." }, 400);
  }

  const parsed = ReactionDeltaSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Delta must be 1 or -1." }, 400);
  }

  const existing = await c.env.DB.prepare(
    `
    SELECT id, company, company_normalized, title, date, deadline,
           category, status, ctc, eligibility, link, notes,
           verifications, flags, is_hidden, created_at
    FROM drives
    WHERE id = ?1
    `
  )
    .bind(id)
    .first<D1DriveRow>();

  if (!existing) {
    return c.json({ error: "Drive not found." }, 404);
  }

  const isAutoHidden =
    existing.is_hidden === 1 &&
    existing.flags >= 5 &&
    existing.flags > existing.verifications;
  if (existing.is_hidden === 1 && !isAutoHidden) {
    return c.json({ error: "Drive not found." }, 404);
  }

  const ipHash = await hashIpKey("reaction", extractClientIp(c.req.raw));
  const delta = parsed.data.delta;

  const reactionResult =
    delta === 1
      ? await c.env.DB.prepare(
          `INSERT OR IGNORE INTO drive_reactions (drive_id, ip_hash, kind) VALUES (?1, ?2, ?3)`
        )
          .bind(id, ipHash, kind)
          .run()
      : await c.env.DB.prepare(
          `DELETE FROM drive_reactions WHERE drive_id = ?1 AND ip_hash = ?2 AND kind = ?3`
        )
          .bind(id, ipHash, kind)
          .run();

  if ((reactionResult.meta?.changes ?? 0) === 0) {
    return c.json({
      drive: mapRowToDrive(existing),
      hidden: existing.is_hidden === 1,
    });
  }

  const updateSql =
    kind === "verify"
      ? `
      UPDATE drives
      SET
        verifications = MAX(0, verifications + ?1),
        is_hidden = CASE
          WHEN flags >= 5 AND flags > MAX(0, verifications + ?1) THEN 1
          ELSE 0
        END
      WHERE id = ?2 AND (is_hidden = 0 OR (flags >= 5 AND flags > verifications))
      RETURNING id, company, company_normalized, title, date, deadline,
                category, status, ctc, eligibility, link, notes,
                verifications, flags, is_hidden, created_at
      `
      : `
      UPDATE drives
      SET
        flags = MAX(0, flags + ?1),
        is_hidden = CASE
          WHEN MAX(0, flags + ?1) >= 5 AND MAX(0, flags + ?1) > verifications THEN 1
          ELSE 0
        END
      WHERE id = ?2 AND (is_hidden = 0 OR (flags >= 5 AND flags > verifications))
      RETURNING id, company, company_normalized, title, date, deadline,
                category, status, ctc, eligibility, link, notes,
                verifications, flags, is_hidden, created_at
      `;

  const updated = await c.env.DB.prepare(updateSql)
    .bind(delta, id)
    .first<D1DriveRow>();

  if (!updated) {
    return c.json({ error: "Drive not found." }, 404);
  }

  const listUrl = new URL("/api/drives", c.req.url).toString();
  await purgeDefaultDrivesCache(listUrl);

  return c.json({
    drive: mapRowToDrive(updated),
    hidden: updated.is_hidden === 1,
  });
}

drivesRouter.post(
  "/:id/verify",
  rateLimit("verify-drive", 30, ONE_HOUR_MS),
  (c) => handleReaction(c, "verify")
);

drivesRouter.delete(
  "/:id",
  rateLimit("admin-delete", 10, ONE_HOUR_MS),
  adminAuth,
  async (c) => {
  const id = c.req.param("id") ?? "";
  if (!DRIVE_ID_PATTERN.test(id)) {
    return c.json({ error: "Invalid drive ID." }, 400);
  }

  const hidden = await c.env.DB.prepare(
    `
    UPDATE drives
    SET is_hidden = 1
    WHERE id = ?1
    RETURNING id
    `
  )
    .bind(id)
    .first<{ id: string }>();

  if (!hidden) {
    return c.json({ error: "Drive not found." }, 404);
  }

  const listUrl = new URL("/api/drives", c.req.url).toString();
  await purgeDefaultDrivesCache(listUrl);

  return c.json({ ok: true, id: hidden.id, hidden: true });
});

drivesRouter.post(
  "/:id/flag",
  rateLimit("flag-drive", 15, ONE_HOUR_MS),
  (c) => handleReaction(c, "flag")
);
