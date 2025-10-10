// Using AWS SDK v2 which is available in the Lambda Node.js runtime by default
// eslint-disable-next-line @typescript-eslint/no-var-requires
const AWS = require("aws-sdk");

// Lambda handler for API Gateway proxy integration (REST API)
export const handler = async (event: any) => {
  try {
    if (event.httpMethod && event.httpMethod !== "POST") {
      return cors({
        statusCode: 405,
        body: JSON.stringify({ message: "Method Not Allowed" }),
      });
    }

    const bodyText = event.body || "";
    let body: any;
    try {
      body =
        bodyText && typeof bodyText === "string"
          ? JSON.parse(bodyText)
          : bodyText;
    } catch (e) {
      return cors({
        statusCode: 400,
        body: JSON.stringify({ message: "Invalid JSON body" }),
      });
    }

    // Optional override endpoint in request body (e.g., "/api/events/")
    const endpoint = (body && body.endpoint) || "/api/events/";
    const payload = body && (body.payload ?? body);

    // Fetch Klaviyo API Key from Secrets Manager
    const secretName = process.env.KLAVIYO_API_KEY_SECRET_NAME;
    if (!secretName) {
      console.error("Missing KLAVIYO_API_KEY_SECRET_NAME env var");
      return cors({
        statusCode: 500,
        body: JSON.stringify({ message: "Server is not configured" }),
      });
    }

    const sm = new AWS.SecretsManager();
    const secretResp = await sm
      .getSecretValue({ SecretId: secretName })
      .promise();
    const secretString = secretResp.SecretString;
    if (!secretString) {
      console.error("Secret has no SecretString");
      return cors({
        statusCode: 500,
        body: JSON.stringify({ message: "Secret is empty" }),
      });
    }

    // Secret can be either raw key string or JSON with { KLAVIYO_API_KEY: "..." }
    let apiKey = secretString;
    try {
      const parsed = JSON.parse(secretString);
      if (parsed && parsed.KLAVIYO_API_KEY) {
        apiKey = parsed.KLAVIYO_API_KEY;
      }
    } catch (_) {
      // Not JSON, treat as raw API key
    }

    const baseUrl = process.env.KLAVIYO_BASE_URL || "https://a.klaviyo.com";
    const url = new URL(endpoint, baseUrl).toString();

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Klaviyo-API-Key ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const text = await resp.text();
    const contentType = resp.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const responseBody = isJson ? safeJson(text) : text;

    return cors({
      statusCode: resp.status,
      body: isJson ? JSON.stringify(responseBody) : String(responseBody),
    });
  } catch (err: any) {
    console.error("Unhandled error", err);
    return cors({
      statusCode: 500,
      body: JSON.stringify({ message: "Internal Server Error" }),
    });
  }
};

function cors(response: { statusCode: number; body: string }) {
  return {
    ...response,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
      "Access-Control-Allow-Methods": "OPTIONS,POST",
    },
  };
}

function safeJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}
