import { Hono } from "hono";
import { cors } from "hono/cors";
import { drivesRouter } from "./routes/drives";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env }>();

app.use("/api/*", async (c, next) => {
  const allowedOrigin = c.env.CORS_ORIGIN?.trim() || "*";
  const middleware = cors({
    origin:
      allowedOrigin === "*"
        ? "*"
        : allowedOrigin.split(",").map((s) => s.trim()),
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "x-admin-key"],
    maxAge: 86400,
  });
  return middleware(c, next);
});

app.get("/", (c) => {
  return c.json({
    ok: true,
    service: "unfair-2027-api",
    frontend: "http://localhost:5173",
    endpoints: [
      "GET /api/health",
      "GET /api/drives",
      "POST /api/drives",
      "POST /api/drives/:id/verify",
      "POST /api/drives/:id/flag",
      "DELETE /api/drives/:id (x-admin-key)",
    ],
  });
});

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "unfair-2027-api" });
});

app.route("/api/drives", drivesRouter);

app.onError((err, c) => {
  console.error("[api error]", err);
  return c.json({ error: "Internal server error." }, 500);
});

app.notFound((c) => {
  return c.json({ error: "Not found." }, 404);
});

export default app;
