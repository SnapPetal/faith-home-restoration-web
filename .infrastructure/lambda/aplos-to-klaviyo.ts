// Scheduled Lambda: Fetch from Aplos daily and create a Klaviyo event
// Uses AWS SDK v2 from the Lambda runtime to read secrets
// eslint-disable-next-line @typescript-eslint/no-var-requires
const AWS = require("aws-sdk");

type AnyRecord = Record<string, any>;

export const handler = async (_event: AnyRecord) => {
  const logs: AnyRecord = { stage: "start", now: new Date().toISOString() };
  try {
    // Load configuration
    const sm = new AWS.SecretsManager();

    const klaviyoSecretName = process.env.KLAVIYO_API_KEY_SECRET_NAME;
    const klaviyoBaseUrl = process.env.KLAVIYO_BASE_URL || "https://a.klaviyo.com";

    const aplosSecretName = process.env.APLOS_API_KEY_SECRET_NAME;
    const aplosBaseUrl = process.env.APLOS_BASE_URL || "https://api.aplos.com";
    const aplosEndpoint = process.env.APLOS_ENDPOINT || "/api/v1/donations";
    const aplosAuthScheme = process.env.APLOS_AUTH_SCHEME || "Bearer";

    if (!klaviyoSecretName) throw new Error("KLAVIYO_API_KEY_SECRET_NAME is required");
    if (!aplosSecretName) throw new Error("APLOS_API_KEY_SECRET_NAME is required");

    // Fetch Klaviyo API key
    const klaviyoKey = await readSecretValue(sm, klaviyoSecretName, ["KLAVIYO_API_KEY"]);
    // Fetch Aplos API key
    const aplosKey = await readSecretValue(sm, aplosSecretName, ["APLOS_API_KEY", "API_KEY", "TOKEN"]); // accept common names

    logs.stage = "fetch-aplos";
    const aplosUrl = new URL(aplosEndpoint, aplosBaseUrl).toString();

    const aplosResp = await fetch(aplosUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `${aplosAuthScheme} ${aplosKey}`,
      },
    });

    const aplosText = await aplosResp.text();
    const aplosCt = aplosResp.headers.get("content-type") || "";
    const aplosIsJson = aplosCt.includes("application/json");
    const aplosData: AnyRecord = aplosIsJson ? safeJson(aplosText) : { raw: aplosText };

    if (!aplosResp.ok) {
      throw new Error(`Aplos API error ${aplosResp.status}: ${aplosText}`);
    }

    // Build a minimal Klaviyo event payload. Adjust mapping as needed.
    logs.stage = "post-klaviyo";
    const klaviyoUrl = new URL("/api/events/", klaviyoBaseUrl).toString();

    const eventPayload = buildKlaviyoEvent(aplosData);

    const klaviyoResp = await fetch(klaviyoUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Klaviyo-API-Key ${klaviyoKey}`,
      },
      body: JSON.stringify(eventPayload),
    });

    const klText = await klaviyoResp.text();
    const klCt = klaviyoResp.headers.get("content-type") || "";
    const klIsJson = klCt.includes("application/json");
    const klBody = klIsJson ? safeJson(klText) : klText;

    logs.stage = "done";
    logs.klaviyoStatus = klaviyoResp.status;

    if (!klaviyoResp.ok) {
      console.error("Klaviyo error", { status: klaviyoResp.status, body: klBody });
      return { statusCode: klaviyoResp.status, body: JSON.stringify({ message: "Failed to send Klaviyo event", details: klBody }) };
    }

    console.log("Aplos -> Klaviyo success", { status: klaviyoResp.status });
    return { statusCode: 200, body: JSON.stringify({ ok: true, klaviyoStatus: klaviyoResp.status }) };
  } catch (err: any) {
    console.error("Scheduled task error", { err: err?.message, stack: err?.stack });
    return { statusCode: 500, body: JSON.stringify({ message: "Internal Error" }) };
  }
};

function safeJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text } as AnyRecord;
  }
}

async function readSecretValue(sm: any, name: string, jsonKeys: string[]): Promise<string> {
  const res = await sm.getSecretValue({ SecretId: name }).promise();
  const secretString: string | undefined = res.SecretString;
  if (!secretString) throw new Error(`Secret ${name} has no SecretString`);
  // Try JSON first
  try {
    const parsed = JSON.parse(secretString);
    for (const k of jsonKeys) {
      if (parsed && parsed[k]) return parsed[k];
    }
  } catch {
    // ignore
  }
  return secretString; // treat as raw
}

function buildKlaviyoEvent(aplosData: AnyRecord): AnyRecord {
  // This is a minimal event example; adapt mapping as needed.
  // Klaviyo Events API expects JSON:API structure.
  const nowUnix = Math.floor(Date.now() / 1000);
  const metricName = "Aplos Daily Sync";
  const email = pickFirstEmail(aplosData) || "unknown@example.com"; // replace with mapping

  return {
    data: {
      type: "event",
      attributes: {
        metric: { data: { type: "metric", attributes: { name: metricName } } },
        profile: { data: { type: "profile", attributes: { email } } },
        properties: { source: "aplos", sample: summarize(aplosData) },
        time: nowUnix,
      },
    },
  };
}

function pickFirstEmail(data: AnyRecord): string | undefined {
  // Heuristic placeholder: try common paths for email
  if (typeof data?.email === "string") return data.email;
  if (Array.isArray(data?.data) && data.data.length && typeof data.data[0]?.email === "string") return data.data[0].email;
  return undefined;
}

function summarize(obj: AnyRecord): AnyRecord {
  try {
    const text = JSON.stringify(obj);
    // Keep payload small: truncate if needed
    return { preview: text.slice(0, 1000) };
  } catch {
    return { note: "unserializable" };
  }
}
