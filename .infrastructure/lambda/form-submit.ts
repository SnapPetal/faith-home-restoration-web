import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";
import intakeForms = require("./intake-forms.json");
import { verifyRecaptcha } from "./recaptcha";

const documentClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const ses = new SESv2Client({});

const allowedOrigins = new Set([
  "https://www.faithhomerestoration.org",
  "https://faithhomerestoration.org",
]);
const htmxRequestHeaders = [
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
const maxBodyBytes = 100_000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9+().\-\s]{7,40}$/;
const ssnPattern = /^\d{3}-?\d{2}-?\d{4}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const blank = "—";

type JsonRecord = Record<string, unknown>;
type FieldType =
  | "text"
  | "email"
  | "tel"
  | "date"
  | "number"
  | "textarea"
  | "radio"
  | "checkboxes"
  | "checkbox"
  | "ssn";
type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  maxLength?: number;
};
type Section = { title: string; intro?: string; fields: Field[] };
type IntakeForm = {
  id: "apply" | "contact" | "volunteer";
  htmlId: string;
  path: string;
  submitLabel: string;
  privacyNote: string;
  sections: Section[];
};
type LambdaEvent = {
  body?: string | null;
  isBase64Encoded?: boolean;
  headers?: Record<string, string | undefined>;
  path?: string;
  resource?: string;
  requestContext?: { path?: string; resourcePath?: string };
};
type AnswerValue = string | string[];
type Answers = Record<string, AnswerValue>;

const forms = (intakeForms as { forms: IntakeForm[] }).forms;

const successMessages: Record<IntakeForm["id"], string> = {
  apply:
    "Thank you. Your application was sent to Amy Crawford, and a confirmation was sent to you.",
  contact:
    "Thank you. Your message was sent, and a confirmation was sent to you.",
  volunteer:
    "Thank you. Your volunteer signup was sent, and a confirmation was sent to you.",
};
const confirmationSavedMessage =
  "Thank you. We saved your submission, but we could not send the confirmation email. Please call (512) 552-3259 if you do not hear from us.";
const failureMessage =
  "We could not send your submission right now. Please call (512) 552-3259 or try again.";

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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function formFromPath(path: string | undefined): IntakeForm | undefined {
  if (!path) return undefined;
  return forms.find((form) => path === form.path || path.endsWith(form.path));
}

export function parseAnswers(
  rawBody: string,
  contentType?: string,
): { honeypot: string; recaptchaToken: string; answers: Answers } {
  const trimmed = rawBody.trim();
  const type = contentType?.toLowerCase() ?? "";
  const isForm =
    type.includes("application/x-www-form-urlencoded") ||
    (!type.includes("application/json") &&
      trimmed !== "" &&
      !trimmed.startsWith("{"));

  if (isForm) {
    const params = new URLSearchParams(rawBody);
    const answers: Answers = {};
    for (const key of new Set(params.keys())) {
      if (key === "website" || key === "recaptchaToken") continue;
      const values = params
        .getAll(key)
        .map((value) => value.trim())
        .filter((value) => value !== "");
      if (values.length > 1) answers[key] = values;
      else if (values.length === 1) answers[key] = values[0];
    }
    return {
      honeypot: params.get("website")?.trim() ?? "",
      recaptchaToken: params.get("recaptchaToken")?.trim() ?? "",
      answers,
    };
  }

  if (!trimmed) return { honeypot: "", recaptchaToken: "", answers: {} };
  const parsed = JSON.parse(trimmed) as JsonRecord;
  const answers: Answers = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "website" || key === "recaptchaToken") continue;
    if (Array.isArray(value)) {
      answers[key] = value.map((item) => String(item));
    } else if (typeof value === "string") {
      answers[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      answers[key] = String(value);
    }
  }
  const honeypot = typeof parsed.website === "string" ? parsed.website : "";
  const recaptchaToken =
    typeof parsed.recaptchaToken === "string"
      ? parsed.recaptchaToken.trim()
      : "";
  return { honeypot, recaptchaToken, answers };
}

function defaultMax(field: Field): number {
  if (field.maxLength) return field.maxLength;
  if (field.type === "textarea") return 4000;
  if (field.type === "email") return 254;
  if (field.type === "checkbox") return 10;
  return 500;
}

export function validateAnswers(
  form: IntakeForm,
  rawAnswers: Answers,
): { ok: true; answers: Answers } | { ok: false; error: string } {
  const answers: Answers = {};
  for (const section of form.sections) {
    for (const field of section.fields) {
      const maxLength = defaultMax(field);
      const raw = rawAnswers[field.name];
      if (field.type === "checkboxes") {
        const values = (Array.isArray(raw) ? raw : raw ? [raw] : [])
          .map((value) => cleanText(String(value), 200))
          .filter(Boolean);
        const allowed = new Set(field.options ?? []);
        if (values.some((value) => !allowed.has(value))) {
          return {
            ok: false,
            error: `Choose a listed option for ${field.label}.`,
          };
        }
        if (field.required && values.length === 0) {
          return { ok: false, error: `${field.label} is required.` };
        }
        answers[field.name] = values;
        continue;
      }

      const value = cleanText(
        Array.isArray(raw)
          ? raw.join(", ")
          : typeof raw === "string"
            ? raw
            : "",
        maxLength,
      );
      if (field.required && value === "") {
        return { ok: false, error: `${field.label} is required.` };
      }
      if (value === "") {
        answers[field.name] = "";
        continue;
      }
      if (field.type === "email" && !emailPattern.test(value)) {
        return { ok: false, error: "Please provide a valid email address." };
      }
      if (field.type === "tel" && !phonePattern.test(value)) {
        return {
          ok: false,
          error: `Please provide a valid phone number for ${field.label}.`,
        };
      }
      if (field.type === "ssn" && !ssnPattern.test(value)) {
        return {
          ok: false,
          error:
            "Social Security number should be 9 digits, with or without dashes.",
        };
      }
      if (field.type === "date" && !datePattern.test(value)) {
        return { ok: false, error: `${field.label} should be a date.` };
      }
      if (field.type === "number" && !/^\d{1,3}$/.test(value)) {
        return { ok: false, error: `${field.label} should be a number.` };
      }
      if (
        (field.type === "radio" || field.type === "checkbox") &&
        field.options &&
        !field.options.includes(value)
      ) {
        return {
          ok: false,
          error: `Choose a listed option for ${field.label}.`,
        };
      }
      if (field.type === "checkbox" && field.required && value !== "yes") {
        return {
          ok: false,
          error: "Please confirm the permission statement before submitting.",
        };
      }
      answers[field.name] = value;
    }
  }
  return { ok: true, answers };
}

function displayValue(value: AnswerValue | undefined): string {
  if (Array.isArray(value)) {
    const items = value.map((item) => item.trim()).filter(Boolean);
    return items.length > 0 ? items.join(", ") : blank;
  }
  if (!value || value.trim() === "") return blank;
  if (value === "yes") return "Yes";
  return value.trim();
}

export function applicantEmail(form: IntakeForm, answers: Answers): string {
  const email = answers.email;
  return typeof email === "string" ? email.toLowerCase() : "";
}

export function applicantName(form: IntakeForm, answers: Answers): string {
  if (form.id === "apply") {
    const first = displayValue(answers.firstName);
    const last = displayValue(answers.lastName);
    return [first, last].filter((part) => part !== blank).join(" ");
  }
  const name = displayValue(answers.name);
  return name === blank ? "Someone" : name;
}

export function formatSubmissionText(
  form: IntakeForm,
  answers: Answers,
  submittedAt: string,
  submissionId: string,
): string {
  const lines = [
    `Faith Home Restoration — ${formTitle(form)}`,
    "",
    `Submitted: ${submittedAt}`,
    `Submission ID: ${submissionId}`,
    "",
  ];
  for (const section of form.sections) {
    if (section.title) lines.push(section.title);
    if (section.intro) lines.push(section.intro);
    for (const field of section.fields) {
      const label = field.label.trim();
      lines.push(
        label
          ? `${label}: ${displayValue(answers[field.name])}`
          : displayValue(answers[field.name]),
      );
    }
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}

export function formatSubmissionHtml(
  form: IntakeForm,
  answers: Answers,
  submittedAt: string,
  submissionId: string,
): string {
  const sections = form.sections
    .map((section) => {
      const rows = section.fields
        .map(
          (field) =>
            `<tr><th align="left" valign="top" style="padding:8px 12px 8px 0;font-weight:600">${escapeHtml(
              field.label,
            )}</th><td style="padding:8px 0">${escapeHtml(
              displayValue(answers[field.name]),
            ).replace(/\n/g, "<br>")}</td></tr>`,
        )
        .join("");
      const heading = section.title
        ? `<h2 style="font-size:18px;margin:24px 0 8px">${escapeHtml(section.title)}</h2>`
        : "";
      const intro = section.intro ? `<p>${escapeHtml(section.intro)}</p>` : "";
      return `${heading}${intro}<table style="border-collapse:collapse;width:100%">${rows}</table>`;
    })
    .join("");
  return `<!doctype html><html><body style="font-family:Georgia,serif;color:#1d241f;line-height:1.45"><p>${escapeHtml(
    formTitle(form),
  )}</p><p>Submitted: ${escapeHtml(submittedAt)}<br>Submission ID: ${escapeHtml(
    submissionId,
  )}</p>${sections}</body></html>`;
}

function formTitle(form: IntakeForm): string {
  if (form.id === "apply") return "Program application";
  if (form.id === "contact") return "Contact message";
  return "Volunteer signup";
}

function staffSubject(form: IntakeForm, answers: Answers): string {
  const name = applicantName(form, answers);
  if (form.id === "apply") return `New Faith Home application: ${name}`;
  if (form.id === "contact") return `New Faith Home contact message: ${name}`;
  return `New Faith Home volunteer signup: ${name}`;
}

function confirmationSubject(form: IntakeForm): string {
  if (form.id === "apply")
    return "We received your Faith Home Restoration application";
  if (form.id === "contact")
    return "We received your message to Faith Home Restoration";
  return "We received your Faith Home Restoration volunteer signup";
}

function volunteerCoordinatorEmail(): string {
  return (
    process.env.VOLUNTEER_TO_EMAILS?.split(",")
      .map((email) => email.trim())
      .find(Boolean) || "board@faithhomerestoration.org"
  );
}

function confirmationText(form: IntakeForm, name: string): string {
  const who =
    form.id === "apply"
      ? "Amy Crawford, house manager and administrator,"
      : form.id === "volunteer"
        ? "The Faith Home board"
        : "Amy Crawford and the Faith Home board";
  const contactEmail =
    form.id === "volunteer"
      ? volunteerCoordinatorEmail()
      : "amycrawford@faithhomerestoration.org";
  return [
    `Hello ${name},`,
    "",
    `We received your ${formTitle(form).toLowerCase()}. ${who} will follow up by email or phone.`,
    "",
    "If you need to reach Faith Home sooner, call (512) 552-3259.",
    "",
    "Faith Home Restoration",
    contactEmail,
    "",
  ].join("\n");
}

function recipientsFor(form: IntakeForm): string[] {
  const fallback =
    form.id === "apply"
      ? "amycrawford@faithhomerestoration.org"
      : form.id === "contact"
        ? "amycrawford@faithhomerestoration.org,board@faithhomerestoration.org"
        : volunteerCoordinatorEmail();
  const envName =
    form.id === "apply"
      ? "APPLICATION_TO_EMAILS"
      : form.id === "contact"
        ? "CONTACT_TO_EMAILS"
        : "VOLUNTEER_TO_EMAILS";
  return (process.env[envName]?.trim() || fallback)
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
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
      ? `<div class="alert alert-${htmlVariant} mb-0 py-2 px-3" role="status">${escapeHtml(htmlMessage)}</div>`
      : JSON.stringify(jsonBody),
  };
}

async function sendEmail(input: {
  to: string[];
  replyTo: string[];
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const from =
    process.env.FORM_FROM_EMAIL?.trim() ||
    "Faith Home Restoration <noreply@faithhomerestoration.org>";
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: input.to },
      ReplyToAddresses: input.replyTo,
      Content: {
        Simple: {
          Subject: { Data: input.subject, Charset: "UTF-8" },
          Body: {
            Text: { Data: input.text, Charset: "UTF-8" },
            ...(input.html
              ? { Html: { Data: input.html, Charset: "UTF-8" } }
              : {}),
          },
        },
      },
    }),
  );
}

export async function handler(event: LambdaEvent): Promise<{
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}> {
  try {
    const form = formFromPath(
      event.path ||
        event.resource ||
        event.requestContext?.path ||
        event.requestContext?.resourcePath,
    );
    if (!form) {
      return respond(
        event,
        404,
        { error: "Unknown form." },
        "danger",
        "Unknown form.",
      );
    }

    const rawBody = event.body ?? "";
    const decodedBody = event.isBase64Encoded
      ? Buffer.from(rawBody, "base64").toString("utf8")
      : rawBody;
    if (Buffer.byteLength(decodedBody) > maxBodyBytes) {
      return respond(
        event,
        413,
        { error: "That submission is too large." },
        "danger",
        "That submission is too large.",
      );
    }

    let parsed: { honeypot: string; recaptchaToken: string; answers: Answers };
    try {
      parsed = parseAnswers(
        decodedBody,
        headerValue(event.headers, "content-type"),
      );
    } catch {
      return respond(
        event,
        400,
        { error: "We could not read that submission." },
        "danger",
        "We could not read that submission.",
      );
    }

    if (parsed.honeypot) {
      return respond(
        event,
        200,
        { ok: true },
        "success",
        successMessages[form.id],
      );
    }

    const validated = validateAnswers(form, parsed.answers);
    if (!validated.ok) {
      return respond(
        event,
        400,
        { error: validated.error },
        "danger",
        validated.error,
      );
    }

    const captcha = await verifyRecaptcha({
      token: parsed.recaptchaToken,
      expectedAction: form.id,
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

    const email = applicantEmail(form, validated.answers);
    const submittedAt = new Date().toISOString();
    const submissionId = randomUUID();
    const text = formatSubmissionText(
      form,
      validated.answers,
      submittedAt,
      submissionId,
    );
    const html = formatSubmissionHtml(
      form,
      validated.answers,
      submittedAt,
      submissionId,
    );
    const tableName = process.env.FORM_SUBMISSIONS_TABLE_NAME?.trim();
    if (!tableName) throw new Error("Missing FORM_SUBMISSIONS_TABLE_NAME");

    await documentClient.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          pk: form.id,
          sk: `${submittedAt}#${submissionId}`,
          submissionId,
          submittedAt,
          applicantEmail: email,
          answersJson: JSON.stringify(validated.answers),
        },
      }),
    );

    try {
      await sendEmail({
        to: recipientsFor(form),
        replyTo: [email],
        subject: staffSubject(form, validated.answers),
        text,
        html,
      });
    } catch (error) {
      console.error("Staff email failed", form.id, submissionId, error);
      return respond(
        event,
        502,
        { error: failureMessage },
        "danger",
        failureMessage,
      );
    }

    const staffReplyTo =
      form.id === "volunteer"
        ? volunteerCoordinatorEmail()
        : process.env.STAFF_REPLY_TO_EMAIL?.trim() ||
          "amycrawford@faithhomerestoration.org";
    try {
      await sendEmail({
        to: [email],
        replyTo: [staffReplyTo],
        subject: confirmationSubject(form),
        text: confirmationText(form, applicantName(form, validated.answers)),
      });
    } catch (error) {
      console.error("Confirmation email failed", form.id, submissionId, error);
      return respond(
        event,
        200,
        { ok: true, message: confirmationSavedMessage, submissionId },
        "success",
        confirmationSavedMessage,
      );
    }

    return respond(
      event,
      200,
      { ok: true, message: successMessages[form.id], submissionId },
      "success",
      successMessages[form.id],
    );
  } catch (error) {
    console.error("Form submission failed", error);
    return respond(
      event,
      500,
      { error: failureMessage },
      "danger",
      failureMessage,
    );
  }
}
