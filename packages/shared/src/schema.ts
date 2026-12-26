import { z } from "zod";

export const CATEGORIES = [
  "Mass Hiring",
  "Off-Campus",
  "Product",
  "Big 4",
] as const;

export const STATUSES = [
  "Confirmed",
  "Rolling",
  "Expected",
  "Watchlist",
] as const;

export type DriveCategory = (typeof CATEGORIES)[number];
export type DriveStatus = (typeof STATUSES)[number];

/**
 * Validates YYYY-MM-DD as a real calendar date (no 2027-02-30 or 2027-13-01).
 */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Sanitizes external URLs so only http:// and https:// links are accepted.
 * Rejects javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeHttpUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function normalizeCompanyName(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}

export const DriveDate2027Schema = z
  .string()
  .trim()
  .regex(
    /^2027-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
    "Date must be within 2027 (YYYY-MM-DD)"
  )
  .refine(isValidIsoDate, "Must be a valid calendar date in 2027");

export const OptionalDeadlineSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === "" ||
      (/^(2026-12-(0[1-9]|[12]\d|3[01])|2027-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))$/.test(
        val
      ) &&
        isValidIsoDate(val)),
    "Deadline must be empty or between 2026-12-01 and 2027-12-31"
  );

export const OptionalHttpUrlSchema = z
  .string()
  .trim()
  .max(400, "Official URL must be at most 400 characters")
  .refine(
    (val) => val === "" || sanitizeHttpUrl(val) !== "",
    "Official URL must start with https:// or http://"
  )
  .transform((val) => (val === "" ? "" : sanitizeHttpUrl(val)));

export const CreateDriveSchema = z.object({
  company: z
    .string()
    .trim()
    .min(1, "Company name is required")
    .max(60, "Company name must be at most 60 characters"),
  title: z
    .string()
    .trim()
    .min(2, "Drive / Role title is required")
    .max(120, "Title must be at most 120 characters"),
  date: DriveDate2027Schema,
  deadline: OptionalDeadlineSchema.optional().default(""),
  category: z.enum(CATEGORIES).default("Off-Campus"),
  status: z.enum(STATUSES).default("Expected"),
  ctc: z
    .string()
    .trim()
    .max(40, "Package (CTC) must be at most 40 characters")
    .optional()
    .default(""),
  eligibility: z
    .string()
    .trim()
    .max(120, "Eligibility must be at most 120 characters")
    .optional()
    .default("2027 Batch"),
  link: OptionalHttpUrlSchema.optional().default(""),
  notes: z
    .string()
    .trim()
    .max(300, "Notes must be at most 300 characters")
    .optional()
    .default(""),
  turnstileToken: z
    .string()
    .trim()
    .min(1, "Anti-spam verification token is required"),
});

export type CreateDriveInput = z.input<typeof CreateDriveSchema>;
export type ValidatedCreateDrive = z.output<typeof CreateDriveSchema>;

export const DriveSchema = z.object({
  id: z.string().min(1).max(64),
  company: z.string().min(1).max(60),
  title: z.string().min(2).max(120),
  date: DriveDate2027Schema,
  deadline: z.string(),
  category: z.enum(CATEGORIES),
  status: z.enum(STATUSES),
  ctc: z.string(),
  eligibility: z.string(),
  link: z.string(),
  notes: z.string(),
  verifications: z.number().int().min(0),
  flags: z.number().int().min(0),
  created_at: z.string().optional(),
});

export type Drive = z.infer<typeof DriveSchema>;

export const ReactionDeltaSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]),
});

export type ReactionDeltaInput = z.infer<typeof ReactionDeltaSchema>;

export interface UserPreferences {
  savedIds: string[];
  verifiedIds: string[];
  flaggedIds: string[];
}

export const DEFAULT_PREFS: UserPreferences = {
  savedIds: [],
  verifiedIds: [],
  flaggedIds: [],
};
