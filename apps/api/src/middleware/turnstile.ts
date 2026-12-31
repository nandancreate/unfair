export async function verifyTurnstileToken(
  token: string,
  secretKey: string | undefined,
  remoteIp: string,
  allowDevBypass?: string,
  expectedHostname?: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = secretKey?.trim();
  if (!secret) {
    if (allowDevBypass === "true") {
      return { ok: true };
    }
    return {
      ok: false,
      error: "Anti-spam verification is not configured on this server.",
    };
  }

  if (!token || token === "dev-bypass") {
    return { ok: false, error: "Anti-spam verification challenge is required." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      remoteip: remoteIp,
    });

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );

    const payload = (await response.json()) as {
      success?: boolean;
      hostname?: string;
      action?: string;
    };
    if (!payload.success) {
      return { ok: false, error: "Cloudflare Turnstile verification failed." };
    }

    const allowedHostname = expectedHostname?.trim() || "unfair-u5e.pages.dev";
    if (allowedHostname !== "*" && payload.hostname !== allowedHostname) {
      return { ok: false, error: "Cloudflare Turnstile verification failed." };
    }

    if (payload.action !== "create_drive") {
      console.warn(
        `[turnstile] Unexpected action "${payload.action ?? ""}" (expected "create_drive")`
      );
      // Step 2: Uncomment once apps/web (action: "create_drive") is live and cached clients have refreshed.
      // return { ok: false, error: "Cloudflare Turnstile verification failed." };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to verify anti-spam challenge." };
  }
}
