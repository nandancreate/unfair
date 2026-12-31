import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CreateDriveSchema,
  isValidIsoDate,
  sanitizeHttpUrl,
  normalizeCompanyName,
} from "../src/schema.ts";
import {
  buildGoogleCalendarUrl,
  generateIcsContent,
} from "../src/calendar.ts";

describe("isValidIsoDate", () => {
  it("accepts valid calendar dates like 2027-02-28", () => {
    assert.equal(isValidIsoDate("2027-02-28"), true);
    assert.equal(isValidIsoDate("2027-12-31"), true);
    assert.equal(isValidIsoDate("2024-02-29"), true);
  });

  it("rejects non-existent calendar dates like 2027-02-29", () => {
    assert.equal(isValidIsoDate("2027-02-29"), false);
    assert.equal(isValidIsoDate("2027-04-31"), false);
    assert.equal(isValidIsoDate("2027-13-01"), false);
    assert.equal(isValidIsoDate("2027/02/28"), false);
  });
});

describe("sanitizeHttpUrl", () => {
  it("allows http and https URLs", () => {
    assert.equal(
      sanitizeHttpUrl("https://careers.example.com/jobs?id=1"),
      "https://careers.example.com/jobs?id=1"
    );
    assert.equal(sanitizeHttpUrl("http://example.com"), "http://example.com/");
  });

  it("rejects javascript:, data:, and invalid URLs", () => {
    assert.equal(sanitizeHttpUrl("javascript:alert(1)"), "");
    assert.equal(sanitizeHttpUrl("JAVASCRIPT:void(0)"), "");
    assert.equal(sanitizeHttpUrl("data:text/html,<script>alert(1)</script>"), "");
    assert.equal(sanitizeHttpUrl("file:///etc/passwd"), "");
    assert.equal(sanitizeHttpUrl("not a url"), "");
    assert.equal(sanitizeHttpUrl(""), "");
    assert.equal(sanitizeHttpUrl(undefined), "");
  });
});

describe("normalizeCompanyName", () => {
  it("lowercases and strips non-alphanumeric characters", () => {
    assert.equal(
      normalizeCompanyName("Tata Consultancy Services (TCS)"),
      "tataconsultancyservicestcs"
    );
    assert.equal(normalizeCompanyName("  Google India! "), "googleindia");
    assert.equal(normalizeCompanyName("Zoho Corp."), "zohocorp");
  });
});

describe("CreateDriveSchema", () => {
  it("parses valid input and applies defaults", () => {
    const parsed = CreateDriveSchema.parse({
      company: "  Acme Corp  ",
      title: "  SDE Intern 2027  ",
      date: "2027-06-15",
      turnstileToken: "tok_123",
    });

    assert.equal(parsed.company, "Acme Corp");
    assert.equal(parsed.title, "SDE Intern 2027");
    assert.equal(parsed.date, "2027-06-15");
    assert.equal(parsed.deadline, "");
    assert.equal(parsed.category, "Off-Campus");
    assert.equal(parsed.status, "Expected");
    assert.equal(parsed.ctc, "");
    assert.equal(parsed.eligibility, "2027 Batch");
    assert.equal(parsed.link, "");
    assert.equal(parsed.notes, "");
  });

  it("rejects invalid 2027 dates, javascript: URLs, and missing turnstileToken", () => {
    const badDate = CreateDriveSchema.safeParse({
      company: "Acme",
      title: "SDE",
      date: "2027-02-29",
      turnstileToken: "tok_123",
    });
    assert.equal(badDate.success, false);

    const badLink = CreateDriveSchema.safeParse({
      company: "Acme",
      title: "SDE",
      date: "2027-06-15",
      link: "javascript:alert(1)",
      turnstileToken: "tok_123",
    });
    assert.equal(badLink.success, false);

    const missingToken = CreateDriveSchema.safeParse({
      company: "Acme",
      title: "SDE",
      date: "2027-06-15",
      turnstileToken: "   ",
    });
    assert.equal(missingToken.success, false);
  });
});

describe("buildGoogleCalendarUrl", () => {
  const baseDrive = {
    company: "Acme",
    title: "SDE 1",
    date: "2027-08-20",
    deadline: "2027-08-10",
    category: "Product",
    status: "Confirmed",
    ctc: "24 LPA",
    eligibility: "2027 B.Tech",
    link: "https://acme.example.com/apply",
    notes: "Online assessment",
  };

  it("builds drive mode URL using drive date and exclusive end date", () => {
    const url = new URL(buildGoogleCalendarUrl(baseDrive, "drive"));
    assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
    assert.equal(url.searchParams.get("action"), "TEMPLATE");
    assert.equal(url.searchParams.get("dates"), "20270820/20270821");
    assert.equal(url.searchParams.get("text"), "[UNFAIR 2027] Acme — SDE 1");
    assert.match(url.searchParams.get("details") ?? "", /CTC: 24 LPA/);
  });

  it("builds deadline mode URL when deadline is present", () => {
    const url = new URL(buildGoogleCalendarUrl(baseDrive, "deadline"));
    assert.equal(url.searchParams.get("dates"), "20270810/20270811");
    assert.equal(url.searchParams.get("text"), "[Apply Deadline] Acme — SDE 1");
  });

  it("falls back to drive mode date and title when deadline is empty", () => {
    const url = new URL(
      buildGoogleCalendarUrl({ ...baseDrive, deadline: "" }, "deadline")
    );
    assert.equal(url.searchParams.get("dates"), "20270820/20270821");
    assert.equal(url.searchParams.get("text"), "[UNFAIR 2027] Acme — SDE 1");
  });
});

describe("generateIcsContent", () => {
  it("uses CRLF line endings, escapes special characters, and rolls over Dec 31 to Jan 1", () => {
    const ics = generateIcsContent([
      {
        id: "drv-test-1",
        company: "Acme, Inc.",
        title: "SDE; Backend\\Infra",
        date: "2027-12-31",
        deadline: "2027-12-15",
        category: "Product",
        status: "Confirmed",
        ctc: "20 LPA",
        eligibility: "2027 Batch",
        link: "https://acme.example.com",
        notes: "Round 1; Coding\r\nRound 2, Interview\\HR",
        verifications: 1,
        flags: 0,
      },
    ]);

    assert.ok(ics.includes("\r\n"));
    const lines = ics.split("\r\n");
    assert.ok(lines.includes("DTSTART;VALUE=DATE:20271231"));
    assert.ok(lines.includes("DTEND;VALUE=DATE:20280101"));
    assert.ok(
      lines.includes("SUMMARY:Acme\\, Inc. — SDE\\; Backend\\\\Infra [Confirmed]")
    );
    const descLine = lines.find((l) => l.startsWith("DESCRIPTION:"));
    assert.ok(descLine);
    assert.ok(descLine.includes("Round 1\\; Coding\\nRound 2\\, Interview\\\\HR"));
  });
});
