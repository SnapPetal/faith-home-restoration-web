import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

const siteverifyUrl = "https://www.google.com/recaptcha/api/siteverify";
const minimumScore = 0.5;

export const recaptchaRejectionMessage =
  "We could not confirm this submission. Please try again, or call (512) 552-3259.";

type JsonRecord = Record<string, unknown>;
type SiteverifyResponse = {
  success?: boolean;
  score?: number;
  action?: string;
  "error-codes"?: string[];
};

let secretsClient: SecretsManagerClient | undefined;

function client(): SecretsManagerClient {
  if (!secretsClient) secretsClient = new SecretsManagerClient({});
  return secretsClient;
}

export function parseRecaptchaSecret(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";
  try {
    const parsed = JSON.parse(trimmed) as JsonRecord;
    const key =
      parsed.RECAPTCHA_SECRET_KEY ??
      parsed.secret ??
      parsed.secretKey ??
      parsed.value;
    return typeof key === "string" ? key.trim() : "";
  } catch {
    return trimmed;
  }
}

function isMissingSecret(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: string }).name === "ResourceNotFoundException"
  );
}

// Fail open until a real secret exists. A missing secret, an empty value, or
// a read error must not block applications while the keys are still being set.
export async function readRecaptchaSecret(): Promise<string | undefined> {
  const direct = parseRecaptchaSecret(process.env.RECAPTCHA_SECRET_KEY);
  if (direct) return direct;

  const secretName = process.env.RECAPTCHA_SECRET_NAME?.trim();
  if (!secretName) {
    console.warn("reCAPTCHA secret is not configured; allowing submission.");
    return undefined;
  }

  try {
    const response = await client().send(
      new GetSecretValueCommand({ SecretId: secretName }),
    );
    const secret = parseRecaptchaSecret(response.SecretString);
    if (!secret) {
      console.warn("reCAPTCHA secret is empty; allowing submission.");
      return undefined;
    }
    return secret;
  } catch (error) {
    if (isMissingSecret(error)) {
      console.warn(
        "reCAPTCHA secret faith-home/recaptcha does not exist yet; allowing submission.",
      );
      return undefined;
    }
    console.warn(
      "reCAPTCHA secret could not be read; allowing submission.",
      error,
    );
    return undefined;
  }
}

export async function verifyRecaptcha(input: {
  token: string | undefined;
  expectedAction: string;
  remoteIp?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = await readRecaptchaSecret();
  if (!secret) return { ok: true };

  const token = input.token?.trim() ?? "";
  if (!token) {
    console.warn("reCAPTCHA token is missing", input.expectedAction);
    return { ok: false, error: recaptchaRejectionMessage };
  }

  const body = new URLSearchParams({ secret, response: token });
  if (input.remoteIp) body.set("remoteip", input.remoteIp);

  let payload: SiteverifyResponse;
  try {
    const response = await fetch(siteverifyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!response.ok) {
      console.warn("reCAPTCHA siteverify failed", response.status);
      return { ok: false, error: recaptchaRejectionMessage };
    }
    payload = (await response.json()) as SiteverifyResponse;
  } catch (error) {
    console.warn("reCAPTCHA siteverify request failed", error);
    return { ok: false, error: recaptchaRejectionMessage };
  }

  const score = payload.score;
  if (
    payload.success !== true ||
    payload.action !== input.expectedAction ||
    typeof score !== "number" ||
    score < minimumScore
  ) {
    console.warn("reCAPTCHA rejected submission", {
      action: payload.action,
      expectedAction: input.expectedAction,
      score,
      errors: payload["error-codes"],
    });
    return { ok: false, error: recaptchaRejectionMessage };
  }

  return { ok: true };
}
