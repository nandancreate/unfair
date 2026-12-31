import type { DriveCategory, DriveStatus } from "@pc2027/shared";

export interface Env {
  DB: D1Database;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_EXPECTED_HOSTNAME?: string;
  ALLOW_DEV_TURNSTILE_BYPASS?: string;
  ADMIN_API_KEY?: string;
  CORS_ORIGIN?: string;
}

export interface D1DriveRow {
  id: string;
  external_id: string | null;
  source: "seed" | "community" | "auto-sync";
  company: string;
  company_normalized: string;
  title: string;
  date: string;
  deadline: string | null;
  category: DriveCategory;
  status: DriveStatus;
  ctc: string | null;
  eligibility: string | null;
  link: string | null;
  notes: string | null;
  verifications: number;
  flags: number;
  is_hidden: number;
  created_at: string;
}
