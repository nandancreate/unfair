export async function verifyTurnstileToken(
  token: string,
  secretKey: string | undefined,
  remoteIp: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = secretKey?.trim();
  if (!secret) {
    // Local dev mode when TURNSTILE_SECRET_KEY is not provisioned
    return { ok: true };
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

    const payload = (await response.json()) as { success?: boolean };
    if (!payload.success) {
      return { ok: false, error: "Cloudflare Turnstile verification failed." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to verify anti-spam challenge." };
  }
}
