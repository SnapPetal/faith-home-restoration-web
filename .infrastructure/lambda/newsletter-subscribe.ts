import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

const secrets = new SecretsManagerClient({});
const defaultBaseUrl = "https://a.klaviyo.com";
const klaviyoRevision = "2026-07-15";
const allowedOrigins = new Set([
  "https://www.faithhomerestoration.org",
  "https://faithhomerestoration.org",
]);

type JsonRecord = Record<string, unknown>;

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

export async function handler(event: {
  body?: string | null;
  isBase64Encoded?: boolean;
  headers?: Record<string, string | undefined>;
}): Promise<{ statusCode: number; headers: Record<string, string>; body: string }> {
  const requestOrigin = event.headers?.origin ?? event.headers?.Origin;
  const headers = {
    "Content-Type": "application/json",
    ...(requestOrigin && allowedOrigins.has(requestOrigin)
      ? { "Access-Control-Allow-Origin": requestOrigin, Vary: "Origin" }
      : {}),
    "Access-Control-Allow-Headers": "Content-Type",
  };

  try {
    const rawBody = event.body ?? "{}";
    const decodedBody = event.isBase64Encoded
      ? Buffer.from(rawBody, "base64").toString("utf8")
      : rawBody;
    const body = JSON.parse(decodedBody) as { email?: unknown; website?: unknown };

    // Honeypot field: silently accept bot submissions without calling Klaviyo.
    if (body.website) {
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!isValidEmail(email) || email.length > 254) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Please provide a valid email address." }),
      };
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
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({ error: "We could not process your signup right now." }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: true,
        message: "Please check your email to confirm your subscription.",
      }),
    };
  } catch (error) {
    console.error("Newsletter subscription request failed", error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "We could not process your signup right now." }),
    };
  }
}
