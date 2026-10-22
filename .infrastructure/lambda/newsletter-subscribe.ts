import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import { verifyRecaptcha } from "./recaptcha";

const secrets = new SecretsManagerClient({});
const defaultBaseUrl = "https://a.klaviyo.com";
const klaviyoRevision = "2026-07-15";
const allowedOrigins = new Set([
  "https://www.faithhomerestoration.org",
  "https://faithhomerestoration.org",
]);
const successMessage = "Please check your email to confirm your subscription.";
const htmlSuccessMessage = `Thank you! ${successMessage}`;
const invalidEmailMessage = "Please provide a valid email address.";
const failureMessage = "We could not process your signup right now.";
export const htmxRequestHeaders = [
  "Content-Type",
  "HX-Request",
  "HX-Target",
  "HX-Trigger",
  "HX-Trigger-Name",
  "HX-Current-URL",
  "HX-Boosted",
  "HX-Prompt",
  "HX-History-Restore-Request",
];

type JsonRecord = Record<string, unknown>;
type SubscriptionBody = {
  email?: unknown;
  website?: unknown;
  recaptchaToken?: unknown;
};
type LambdaEvent = {
  body?: string | null;
  isBase64Encoded?: boolean;
  headers?: Record<string, string | undefined>;
};

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function parseSecretValue(value: string): string {
  try {
    const parsed = JSON.parse(value) as JsonRecord;
    const key = parsed.KLAVIYO_API_KEY ?? parsed.apiKey ?? parsed.value;
    return typeof key === "string" ? key.trim() : value.trim();
  } catch {
    return value.trim();
  }
}

async function getKlaviyoApiKey(): Promise<string> {
  const directKey = process.env.KLAVIYO_API_KEY?.trim();
  if (directKey) return directKey;

  const response = await secrets.send(
    new GetSecretValueCommand({
      SecretId: getRequiredEnv("KLAVIYO_API_KEY_SECRET_NAME"),
    }),
  );
  const value = response.SecretString;
  if (!value) throw new Error("Klaviyo secret has no string value");
  return parseSecretValue(value);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function headerValue(
  headers: Record<string, string | undefined> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && value !== undefined) return value;
  }
  return undefined;
}

export function isHtmxRequest(
  headers?: Record<string, string | undefined>,
): boolean {
  return headerValue(headers, "hx-request")?.toLowerCase() === "true";
}

export function parseSubscriptionBody(
  rawBody: string,
  contentType?: string,
): SubscriptionBody {
  const trimmed = rawBody.trim();
  const type = contentType?.toLowerCase() ?? "";
  const isForm =
    type.includes("application/x-www-form-urlencoded") ||
    (!type.includes("application/json") &&
      trimmed !== "" &&
      !trimmed.startsWith("{"));

  if (isForm) {
    const params = new URLSearchParams(rawBody);
    return {
      email: params.get("email") ?? undefined,
      website: params.get("website") ?? undefined,
      recaptchaToken: params.get("recaptchaToken") ?? "",
    };
  }

  if (!trimmed) return {};
  return JSON.parse(trimmed) as SubscriptionBody;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderSubscriptionAlert(
  variant: "success" | "danger",
  message: string,
): string {
  return `<div class="alert alert-${variant} mb-0 py-2 px-3" role="status">${escapeHtml(message)}</div>`;
}

function responseHeaders(
  eventHeaders: Record<string, string | undefined> | undefined,
  html: boolean,
): Record<string, string> {
  const requestOrigin = headerValue(eventHeaders, "origin");
  return {
    "Content-Type": html ? "text/html; charset=utf-8" : "application/json",
    ...(requestOrigin && allowedOrigins.has(requestOrigin)
      ? {
          "Access-Control-Allow-Origin": requestOrigin,
          Vary: "Origin, HX-Request",
        }
      : { Vary: "HX-Request" }),
    "Access-Control-Allow-Headers": htmxRequestHeaders.join(","),
  };
}

function respond(
  event: LambdaEvent,
  statusCode: number,
  jsonBody: JsonRecord,
  htmlVariant: "success" | "danger",
  htmlMessage: string,
): { statusCode: number; headers: Record<string, string>; body: string } {
  const html = isHtmxRequest(event.headers);
  return {
    statusCode,
    headers: responseHeaders(event.headers, html),
    body: html
      ? renderSubscriptionAlert(htmlVariant, htmlMessage)
      : JSON.stringify(jsonBody),
  };
}

export function buildNewsletterSubscriptionPayload(
  email: string,
  listId: string,
): JsonRecord {
  return {
    data: {
      type: "profile-subscription-bulk-create-job",
      attributes: {
        custom_source: "Faith Home Restoration website updates signup",
        profiles: {
          data: [
            {
              type: "profile",
              attributes: {
                email,
                subscriptions: {
                  email: { marketing: { consent: "SUBSCRIBED" } },
                },
              },
            },
          ],
        },
      },
      relationships: {
        list: { data: { type: "list", id: listId } },
      },
    },
  };
}

export async function handler(event: LambdaEvent): Promise<{
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}> {
  try {
    const rawBody = event.body ?? "";
    const decodedBody = event.isBase64Encoded
      ? Buffer.from(rawBody, "base64").toString("utf8")
      : rawBody;
    const body = parseSubscriptionBody(
      decodedBody,
      headerValue(event.headers, "content-type"),
    );

    // Honeypot field: silently accept bot submissions without calling Klaviyo.
    if (body.website) {
      return respond(event, 200, { ok: true }, "success", htmlSuccessMessage);
    }

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!isValidEmail(email) || email.length > 254) {
      return respond(
        event,
        400,
        { error: invalidEmailMessage },
        "danger",
        invalidEmailMessage,
      );
    }

    const captcha = await verifyRecaptcha({
      token: typeof body.recaptchaToken === "string" ? body.recaptchaToken : "",
      expectedAction: "newsletter",
    });
    if (!captcha.ok) {
      return respond(
        event,
        400,
        { error: captcha.error },
        "danger",
        captcha.error,
      );
    }

    const apiKey = await getKlaviyoApiKey();
    const response = await fetch(
      `${process.env.KLAVIYO_BASE_URL?.trim() || defaultBaseUrl}/api/profile-subscription-bulk-create-jobs`,
      {
        method: "POST",
        headers: {
          Authorization: `Klaviyo-API-Key ${apiKey}`,
          Accept: "application/vnd.api+json",
          "Content-Type": "application/vnd.api+json",
          revision: klaviyoRevision,
        },
        body: JSON.stringify(
          buildNewsletterSubscriptionPayload(
            email,
            process.env.KLAVIYO_MARKETING_LIST_ID?.trim() || "WCLiLQ",
          ),
        ),
      },
    );

    if (!response.ok) {
      console.error("Klaviyo newsletter subscription failed", response.status);
      return respond(
        event,
        502,
        { error: failureMessage },
        "danger",
        failureMessage,
      );
    }

    return respond(
      event,
      200,
      { ok: true, message: successMessage },
      "success",
      htmlSuccessMessage,
    );
  } catch (error) {
    console.error("Newsletter subscription request failed", error);
    return respond(
      event,
      500,
      { error: failureMessage },
      "danger",
      failureMessage,
    );
  }
}
