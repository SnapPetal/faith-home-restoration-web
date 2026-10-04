import { privateDecrypt, constants as cryptoConstants } from "crypto";
import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import {
  GetParameterCommand,
  PutParameterCommand,
  SSMClient,
} from "@aws-sdk/client-ssm";

type JsonRecord = Record<string, unknown>;

type SyncState = {
  lastSuccessfulSyncAt: string | null;
  processedContributionIds: number[];
};

type AplosListContribution = {
  id: number;
  date?: string;
  created?: string;
  modified?: string;
  name?: string;
};

type AplosPurpose = {
  id?: number;
  name?: string;
  fund?: {
    id?: number;
    name?: string;
  };
};

type AplosContributionLine = {
  amount?: number;
  contact?: {
    id?: number;
    firstname?: string;
    lastname?: string;
    type?: string;
    email?: string;
  };
  purpose?: AplosPurpose;
  note?: string;
  expense_amount?: number;
  is_ntd?: boolean;
  ntd_amount?: number;
};

type AplosRecurring =
  | boolean
  | string
  | {
      id?: number;
      frequency?: string | null;
    };

type AplosContribution = {
  id: number;
  amount?: number;
  created?: string;
  modified?: string;
  date?: string;
  description?: string;
  name?: string;
  deposit_transaction_id?: number;
  is_recurring?: boolean;
  recurring?: AplosRecurring;
  frequency?: string;
  lines?: AplosContributionLine[];
};

type AplosContact = {
  id: number;
  firstname?: string;
  lastname?: string;
  companyname?: string;
  type?: string;
  email?: string;
  emails?: { address?: string; is_primary?: boolean; name?: string }[];
  phones?: { telnum?: string; is_primary?: boolean }[];
};

type SyncResult = {
  processedContributionIds: number[];
  skippedContributionIds: number[];
  checkpoint: string | null;
  dryRun: boolean;
};

const DEFAULT_KLAVIYO_BASE_URL = "https://a.klaviyo.com";
const DEFAULT_APLOS_AUTH_BASE_URL = "https://app.aplos.com";
const DEFAULT_APLOS_BASE_URL = "https://app.aplos.com";
const DEFAULT_APLOS_ENDPOINT = "/hermes/api/v1/contributions";
const DEFAULT_APLOS_SYNC_STATE_PARAM_NAME =
  "/faith-home/aplos-klaviyo/sync-state";
const DEFAULT_APLOS_SYNC_LOOKBACK_HOURS = 72;
const DEFAULT_APLOS_PAGE_SIZE = 100;
const DEFAULT_KLAVIYO_METRIC_NAME = "Faith Home Donation";
const KLAVIYO_REVISION = "2025-04-15";
const MAX_PROCESSED_IDS = 500;

const secretsClient = new SecretsManagerClient({});
const ssmClient = new SSMClient({});

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getEnv(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

function getNumberEnv(name: string, fallback: number): number {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Environment variable ${name} must be a number.`);
  }

  return parsed;
}

function getBooleanEnv(name: string, fallback: boolean): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  if (!value) {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(value);
}

function ensureLeadingSlash(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

export function normalizeAplosPrivateKey(value: string): string {
  const normalized = value.includes("\\n")
    ? value.replace(/\\n/g, "\n")
    : value;
  if (normalized.includes("-----BEGIN")) {
    return normalized;
  }

  const base64Key = normalized.replace(/\s+/g, "");
  const lines = base64Key.match(/.{1,64}/g) || [];
  return [
    "-----BEGIN PRIVATE KEY-----",
    ...lines,
    "-----END PRIVATE KEY-----",
  ].join("\n");
}

function parseSecretValue(secretString: string): string {
  try {
    const parsed = JSON.parse(secretString) as JsonRecord;
    return (
      (parsed.KLAVIYO_API_KEY as string | undefined) ||
      (parsed.APLOS_PRIVATE_KEY as string | undefined) ||
      (parsed.PRIVATE_KEY as string | undefined) ||
      secretString
    );
  } catch {
    return secretString;
  }
}

function parseSecretJson(secretString: string): JsonRecord {
  try {
    return JSON.parse(secretString) as JsonRecord;
  } catch {
    return {};
  }
}

async function getSecret(secretName: string): Promise<string> {
  const response = await secretsClient.send(
    new GetSecretValueCommand({
      SecretId: secretName,
    }),
  );

  if (!response.SecretString) {
    throw new Error(`Secret ${secretName} did not contain a SecretString.`);
  }

  return response.SecretString;
}

async function getKlaviyoApiKey(): Promise<string> {
  if (process.env.KLAVIYO_API_KEY?.trim()) {
    return getRequiredEnv("KLAVIYO_API_KEY");
  }

  const secretName = getRequiredEnv("KLAVIYO_API_KEY_SECRET_NAME");
  return parseSecretValue(await getSecret(secretName)).trim();
}

async function getAplosPrivateKey(): Promise<string> {
  if (process.env.APLOS_PRIVATE_KEY_PEM?.trim()) {
    return normalizeAplosPrivateKey(getRequiredEnv("APLOS_PRIVATE_KEY_PEM"));
  }

  const secretName = getRequiredEnv("APLOS_PRIVATE_KEY_SECRET_NAME");
  return normalizeAplosPrivateKey(
    parseSecretValue(await getSecret(secretName)).trim(),
  );
}

async function getAplosAccountId(): Promise<string | undefined> {
  if (process.env.APLOS_ACCOUNT_ID?.trim()) {
    return getRequiredEnv("APLOS_ACCOUNT_ID");
  }

  if (
    process.env.LOCAL_RUN === "true" ||
    process.env.APLOS_PRIVATE_KEY_PEM?.trim()
  ) {
    return undefined;
  }

  const secretName = process.env.APLOS_PRIVATE_KEY_SECRET_NAME?.trim();
  if (!secretName) {
    return undefined;
  }

  const parsed = parseSecretJson(await getSecret(secretName));
  const accountId = [
    parsed.APLOS_ACCOUNT_ID,
    parsed["aplos-account-id"],
    parsed.ACCOUNT_ID,
    parsed.ACCOUNTID,
  ].find((value) => typeof value === "string" && value.trim().length > 0);

  return typeof accountId === "string" ? accountId.trim() : undefined;
}

function decryptAplosToken(
  encryptedToken: string,
  privateKeyPem: string,
): string {
  const decryptedBuffer = privateDecrypt(
    {
      key: privateKeyPem,
      padding: cryptoConstants.RSA_PKCS1_PADDING,
    },
    Buffer.from(encryptedToken, "base64"),
  );

  return decryptedBuffer.toString("utf8");
}

async function fetchJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Request failed: ${response.status} ${response.statusText} for ${input}: ${body}`,
    );
  }
  return (await response.json()) as T;
}

async function getAplosAccessToken(
  clientId: string,
  privateKeyPem: string,
  authBaseUrl: string,
): Promise<string> {
  const response = await fetchJson<{
    data?: { token?: string };
  }>(`${authBaseUrl}/hermes/api/v1/auth/${clientId}`);

  const encryptedToken = response.data?.token;
  if (!encryptedToken) {
    throw new Error("Aplos auth response did not include a token.");
  }

  return decryptAplosToken(encryptedToken, privateKeyPem);
}

export function buildAplosHeaders(
  accessToken: string,
  accountId?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer: ${accessToken}`,
    Accept: "application/json",
  };

  if (accountId) {
    headers["aplos-account-id"] = accountId;
  }

  return headers;
}

function toAplosTimestamp(date: Date): string {
  const pad = (value: number, digits = 2) =>
    value.toString().padStart(digits, "0");
  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hours = pad(date.getUTCHours());
  const minutes = pad(date.getUTCMinutes());
  const seconds = pad(date.getUTCSeconds());
  const millis = pad(date.getUTCMilliseconds(), 3);
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${millis}+0000`;
}

async function listUpdatedContributions(
  accessToken: string,
  accountId: string | undefined,
  baseUrl: string,
  endpoint: string,
  lastUpdatedAfter: string,
  pageSize: number,
): Promise<AplosListContribution[]> {
  const headers = buildAplosHeaders(accessToken, accountId);
  const contributions: AplosListContribution[] = [];
  const startUrl = new URL(`${baseUrl}${ensureLeadingSlash(endpoint)}`);
  startUrl.searchParams.set("f_lastupdated", lastUpdatedAfter);
  startUrl.searchParams.set("page_size", String(pageSize));

  let nextUrl: string | undefined = startUrl.toString();

  while (nextUrl) {
    const response: {
      links?: { next?: string };
      data?: { contributions?: AplosListContribution[] };
    } = await fetchJson<{
      links?: { next?: string };
      data?: { contributions?: AplosListContribution[] };
    }>(nextUrl, {
      headers,
    });

    contributions.push(...(response.data?.contributions || []));

    nextUrl = response.links?.next
      ? new URL(response.links.next, `${baseUrl}/`).toString()
      : undefined;
  }

  return contributions;
}

async function getContributionDetails(
  contributionId: number,
  accessToken: string,
  accountId: string | undefined,
  baseUrl: string,
): Promise<AplosContribution> {
  const response = await fetchJson<{
    data?: { contribution?: AplosContribution };
  }>(`${baseUrl}/hermes/api/v1/contributions/${contributionId}`, {
    headers: buildAplosHeaders(accessToken, accountId),
  });

  if (!response.data?.contribution) {
    throw new Error(
      `Contribution ${contributionId} was missing from response.`,
    );
  }

  return response.data.contribution;
}

async function getContactDetails(
  contactId: number,
  fallbackContact: AplosContributionLine["contact"] | undefined,
  accessToken: string,
  accountId: string | undefined,
  baseUrl: string,
  cache: Map<number, AplosContact>,
): Promise<AplosContact | null> {
  const cached = cache.get(contactId);
  if (cached) {
    return cached;
  }

  const response = await fetchJson<{
    data?: { contacts?: AplosContact[] };
  }>(`${baseUrl}/hermes/api/v1/contacts/${contactId}`, {
    headers: buildAplosHeaders(accessToken, accountId),
  });

  const contact = response.data?.contacts?.[0] || null;
  if (contact) {
    cache.set(contactId, contact);
    return contact;
  }

  const fallbackName = [fallbackContact?.firstname, fallbackContact?.lastname]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" ");
  if (!fallbackName) {
    return null;
  }

  const searchUrl = new URL(`${baseUrl}/hermes/api/v1/contacts`);
  searchUrl.searchParams.set("f_name", fallbackName);
  const searchResponse = await fetchJson<{
    data?: { contacts?: AplosContact[] };
  }>(searchUrl.toString(), {
    headers: buildAplosHeaders(accessToken, accountId),
  });
  const searchedContact =
    searchResponse.data?.contacts?.find((item) => item.id === contactId) ||
    null;
  if (searchedContact) {
    cache.set(contactId, searchedContact);
  }

  return searchedContact;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getContributionCheckpoint(
  contribution: Pick<AplosContribution, "modified" | "created">,
): string | null {
  return (
    parseDate(contribution.modified)?.toISOString() ||
    parseDate(contribution.created)?.toISOString() ||
    null
  );
}

async function getSyncState(paramName: string): Promise<SyncState> {
  if (process.env.LOCAL_RUN === "true") {
    return { lastSuccessfulSyncAt: null, processedContributionIds: [] };
  }

  try {
    const response = await ssmClient.send(
      new GetParameterCommand({
        Name: paramName,
      }),
    );

    if (!response.Parameter?.Value) {
      return { lastSuccessfulSyncAt: null, processedContributionIds: [] };
    }

    const parsed = JSON.parse(response.Parameter.Value) as Partial<SyncState>;
    return {
      lastSuccessfulSyncAt: parsed.lastSuccessfulSyncAt || null,
      processedContributionIds: Array.isArray(parsed.processedContributionIds)
        ? parsed.processedContributionIds.filter(
            (value): value is number => typeof value === "number",
          )
        : [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const errorType =
      typeof error === "object" && error !== null && "__type" in error
        ? String((error as { __type?: string }).__type)
        : "";
    if (
      message.includes("ParameterNotFound") ||
      errorType.includes("ParameterNotFound")
    ) {
      return { lastSuccessfulSyncAt: null, processedContributionIds: [] };
    }
    throw error;
  }
}

async function putSyncState(
  paramName: string,
  state: SyncState,
): Promise<void> {
  if (process.env.LOCAL_RUN === "true") {
    return;
  }

  await ssmClient.send(
    new PutParameterCommand({
      Name: paramName,
      Type: "String",
      Overwrite: true,
      Value: JSON.stringify(state),
    }),
  );
}

function getContactPhone(contact: AplosContact | null): string | undefined {
  return contact?.phones?.find((phone) => phone.is_primary)?.telnum;
}

const DONOR_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeDonorEmail(value: string | undefined): string {
  const email = value?.trim() ?? "";
  if (!email || email.length > 254 || !DONOR_EMAIL_PATTERN.test(email)) {
    return "";
  }

  return email;
}

export function getContactEmail(
  contact: AplosContact | null,
  fallbackEmail?: string,
): string {
  const directEmail = normalizeDonorEmail(contact?.email);
  if (directEmail) {
    return directEmail;
  }

  const primaryEmail = normalizeDonorEmail(
    contact?.emails?.find((email) => email.is_primary && email.address?.trim())
      ?.address,
  );
  if (primaryEmail) {
    return primaryEmail;
  }

  const anyEmail = normalizeDonorEmail(
    contact?.emails?.find((email) => email.address?.trim())?.address,
  );
  if (anyEmail) {
    return anyEmail;
  }

  return normalizeDonorEmail(fallbackEmail);
}

/**
 * Email entered with the gift. On the Aplos Contributions API that address
 * is `lines[].contact.email` (the contact object on each contribution line).
 * Create and update requests send it there. The published GET example does
 * not show it. The people-record address from GET /contacts (`email` and
 * `emails[]`) is only the fallback.
 */
export function getContributionFormEmail(
  contribution: Pick<AplosContribution, "lines">,
): string {
  for (const line of contribution.lines ?? []) {
    const formEmail = normalizeDonorEmail(line.contact?.email);
    if (formEmail) {
      return formEmail;
    }
  }

  return "";
}

export function selectDonorEmail(
  contribution: Pick<AplosContribution, "lines">,
  contact: AplosContact | null,
): string {
  return getContributionFormEmail(contribution) || getContactEmail(contact);
}

function uniqueStrings(values: Array<string | undefined>): string[] {
  return Array.from(
    new Set(values.filter((value): value is string => Boolean(value?.trim()))),
  );
}

export function getRecurringFlag(
  contribution: Pick<
    AplosContribution,
    "is_recurring" | "recurring" | "frequency"
  >,
): boolean | null {
  if (typeof contribution.is_recurring === "boolean") {
    return contribution.is_recurring;
  }

  if (typeof contribution.recurring === "boolean") {
    return contribution.recurring;
  }

  if (contribution.recurring && typeof contribution.recurring === "object") {
    return true;
  }

  if (
    typeof contribution.recurring === "string" &&
    contribution.recurring.trim()
  ) {
    return true;
  }

  if (contribution.frequency?.trim()) {
    return true;
  }

  return null;
}

export function buildKlaviyoEventPayload(
  contribution: AplosContribution,
  contact: AplosContact | null,
  contactEmail: string,
  metricName: string,
): JsonRecord {
  const primaryLine = contribution.lines?.[0];
  const lines = contribution.lines || [];
  const purposeNames = uniqueStrings(lines.map((line) => line.purpose?.name));
  const fundNames = uniqueStrings(
    lines.map((line) => line.purpose?.fund?.name),
  );
  const amount = contribution.amount || 0;
  const lineItems = lines.map((line) => ({
    amount: line.amount || 0,
    purpose: line.purpose?.name || null,
    fund: line.purpose?.fund?.name || null,
    note: line.note || null,
    is_non_tax_deductible: line.is_ntd || false,
    non_tax_deductible_amount: line.ntd_amount || 0,
  }));
  const aplosEventTime =
    parseDate(contribution.modified)?.toISOString() ||
    parseDate(contribution.created)?.toISOString() ||
    (contribution.date
      ? new Date(`${contribution.date}T12:00:00.000Z`).toISOString()
      : undefined);

  const profileAttributes: JsonRecord = {
    email: contactEmail,
  };

  if (contact?.firstname || primaryLine?.contact?.firstname) {
    profileAttributes.first_name =
      contact?.firstname || primaryLine?.contact?.firstname;
  }
  if (contact?.lastname || primaryLine?.contact?.lastname) {
    profileAttributes.last_name =
      contact?.lastname || primaryLine?.contact?.lastname;
  }
  if (contact?.companyname) {
    profileAttributes.organization = contact.companyname;
  }

  const phoneNumber = getContactPhone(contact);
  if (phoneNumber) {
    profileAttributes.phone_number = phoneNumber;
  }

  const eventAttributes: JsonRecord = {
    properties: {
      aplos_contribution_id: contribution.id,
      transaction_id: contribution.deposit_transaction_id ?? null,
      amount,
      value: amount,
      currency: "USD",
      donation_date: contribution.date || null,
      created_at: contribution.created || null,
      modified_at: contribution.modified || null,
      aplos_event_time: aplosEventTime || null,
      source: "Aplos",
      campaign: purposeNames[0] || null,
      purpose_names: purposeNames,
      fund: fundNames[0] || null,
      fund_names: fundNames,
      recurring: getRecurringFlag(contribution),
      line_items: lineItems,
    },
    value: amount,
    value_currency: "USD",
    unique_id: String(contribution.id),
    metric: {
      data: {
        type: "metric",
        attributes: {
          name: metricName,
        },
      },
    },
    profile: {
      data: {
        type: "profile",
        attributes: profileAttributes,
      },
    },
  };

  return {
    data: {
      type: "event",
      attributes: eventAttributes,
    },
  };
}

async function postKlaviyoEvent(
  apiKey: string,
  baseUrl: string,
  payload: JsonRecord,
): Promise<void> {
  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      Authorization: `Klaviyo-API-Key ${apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      revision: KLAVIYO_REVISION,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      `Klaviyo event request failed: ${response.status} ${response.statusText}`,
    );
  }
}

function uniqueNumbers(values: number[]): number[] {
  return Array.from(new Set(values));
}

export async function runSync(): Promise<SyncResult> {
  const aplosClientId = getRequiredEnv("APLOS_CLIENT_ID");
  const aplosAuthBaseUrl = getEnv(
    "APLOS_AUTH_BASE_URL",
    DEFAULT_APLOS_AUTH_BASE_URL,
  );
  const aplosBaseUrl = getEnv("APLOS_BASE_URL", DEFAULT_APLOS_BASE_URL);
  const klaviyoBaseUrl = getEnv("KLAVIYO_BASE_URL", DEFAULT_KLAVIYO_BASE_URL);
  const metricName = getEnv("KLAVIYO_METRIC_NAME", DEFAULT_KLAVIYO_METRIC_NAME);
  const syncStateParamName = getEnv(
    "APLOS_SYNC_STATE_PARAM_NAME",
    DEFAULT_APLOS_SYNC_STATE_PARAM_NAME,
  );
  const syncLookbackHours = getNumberEnv(
    "APLOS_SYNC_LOOKBACK_HOURS",
    DEFAULT_APLOS_SYNC_LOOKBACK_HOURS,
  );
  const pageSize = getNumberEnv("APLOS_PAGE_SIZE", DEFAULT_APLOS_PAGE_SIZE);
  const dryRun = getBooleanEnv("DRY_RUN", false);
  const aplosEndpoint = getEnv("APLOS_ENDPOINT", DEFAULT_APLOS_ENDPOINT);

  const [privateKeyPem, klaviyoApiKey, accountId, syncState] =
    await Promise.all([
      getAplosPrivateKey(),
      getKlaviyoApiKey(),
      getAplosAccountId(),
      getSyncState(syncStateParamName),
    ]);

  const token = await getAplosAccessToken(
    aplosClientId,
    privateKeyPem,
    aplosAuthBaseUrl,
  );
  const fallbackStartDate = new Date(
    Date.now() - syncLookbackHours * 60 * 60 * 1000,
  );
  const checkpointDate =
    parseDate(syncState.lastSuccessfulSyncAt || undefined) || fallbackStartDate;
  const overlapCheckpoint = new Date(checkpointDate.getTime() - 5 * 60 * 1000);
  const lastUpdatedFilter = toAplosTimestamp(overlapCheckpoint);

  const updatedContributions = await listUpdatedContributions(
    token,
    accountId,
    aplosBaseUrl,
    aplosEndpoint,
    lastUpdatedFilter,
    pageSize,
  );

  const seenIds = new Set(syncState.processedContributionIds);
  const processedContributionIds: number[] = [];
  const skippedContributionIds: number[] = [];
  const contactCache = new Map<number, AplosContact>();
  let newestCheckpoint = syncState.lastSuccessfulSyncAt;

  const sortedContributions = updatedContributions.sort((left, right) => {
    const leftDate = parseDate(left.modified || left.created)?.getTime() || 0;
    const rightDate =
      parseDate(right.modified || right.created)?.getTime() || 0;
    return leftDate - rightDate;
  });

  for (const contributionSummary of sortedContributions) {
    if (seenIds.has(contributionSummary.id)) {
      skippedContributionIds.push(contributionSummary.id);
      newestCheckpoint =
        getContributionCheckpoint(contributionSummary) || newestCheckpoint;
      continue;
    }

    const contribution = await getContributionDetails(
      contributionSummary.id,
      token,
      accountId,
      aplosBaseUrl,
    );

    const primaryLine = contribution.lines?.[0];
    const primaryContactId = primaryLine?.contact?.id;
    const contact = primaryContactId
      ? await getContactDetails(
          primaryContactId,
          primaryLine.contact,
          token,
          accountId,
          aplosBaseUrl,
          contactCache,
        )
      : null;
    const contactEmail = selectDonorEmail(contribution, contact);

    if (!contactEmail) {
      skippedContributionIds.push(contribution.id);
      seenIds.add(contribution.id);
      newestCheckpoint =
        getContributionCheckpoint(contribution) || newestCheckpoint;
      continue;
    }

    const payload = buildKlaviyoEventPayload(
      contribution,
      contact,
      contactEmail,
      metricName,
    );

    if (!dryRun) {
      // The event payload upserts the donor profile. It does not set marketing
      // consent or add the profile to a list. Newsletter signup is separate.
      await postKlaviyoEvent(klaviyoApiKey, klaviyoBaseUrl, payload);
    }

    processedContributionIds.push(contribution.id);
    seenIds.add(contribution.id);

    const candidateCheckpoint =
      getContributionCheckpoint(contribution) || newestCheckpoint;

    newestCheckpoint = candidateCheckpoint || newestCheckpoint;
  }

  const nextState: SyncState = {
    lastSuccessfulSyncAt: newestCheckpoint || new Date().toISOString(),
    processedContributionIds: uniqueNumbers([
      ...syncState.processedContributionIds,
      ...processedContributionIds,
      ...skippedContributionIds,
    ]).slice(-MAX_PROCESSED_IDS),
  };

  if (!dryRun) {
    await putSyncState(syncStateParamName, nextState);
  }

  return {
    processedContributionIds,
    skippedContributionIds,
    checkpoint: dryRun
      ? syncState.lastSuccessfulSyncAt
      : nextState.lastSuccessfulSyncAt,
    dryRun,
  };
}

export async function handler(): Promise<{
  ok: true;
  result: SyncResult;
}> {
  const result = await runSync();
  console.log("Aplos to Klaviyo sync complete", result);
  return { ok: true, result };
}
