import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const apiKey = process.env.KLAVIYO_API_KEY?.trim();
const listId = process.env.KLAVIYO_LIST_ID?.trim() || "WCLiLQ";
const baseUrl = "https://a.klaviyo.com/api";
const revision = "2024-02-15";
const htmlPath = resolve(process.cwd(), "../../Downloads/Faith-Home-Summer-Newsletter-2026-Klaviyo.html");

if (!apiKey) throw new Error("KLAVIYO_API_KEY is missing.");

async function klaviyo(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Klaviyo-API-Key ${apiKey}`,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
      revision,
      ...(options.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Klaviyo ${response.status}: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body;
}

const html = await readFile(htmlPath, "utf8");

const templateName = "Faith Home Restoration - Summer Newsletter 2026";
const existingTemplates = await klaviyo(
  `/templates?filter=${encodeURIComponent(`contains(name,'${templateName}')`)}`,
  { headers: { Accept: "application/vnd.api+json" } },
);
let templateId = existingTemplates.data?.[0]?.id;
if (!templateId) {
  const template = await klaviyo("/templates", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "template",
        attributes: { name: templateName, editor_type: "CODE", html },
      },
    }),
  });
  templateId = template.data.id;
}

const campaign = await klaviyo("/campaigns", {
  method: "POST",
  body: JSON.stringify({
    data: {
      type: "campaign",
      attributes: {
        name: "Summer Newsletter 2026",
        audiences: { included: [listId], excluded: [] },
        send_strategy: { method: "immediate" },
        send_options: { use_smart_sending: true },
        tracking_options: {
          is_add_utm: false,
          utm_params: [],
          is_tracking_clicks: true,
          is_tracking_opens: true,
        },
        "campaign-messages": {
          data: [{
            type: "campaign-message",
            attributes: {
              channel: "email",
              label: "Summer Newsletter email",
              content: {
                subject: "Summer Newsletter 2026",
                preview_text: "Summer 2026 news from Faith Home Restoration.",
                from_email: "amycrawford@faithhomerestoration.org",
                from_label: "Faith Home Restoration",
                reply_to_email: "amycrawford@faithhomerestoration.org",
              },
            },
          }],
        },
      },
    },
  }),
});

const messageId = campaign.data.relationships?.["campaign-messages"]?.data?.[0]?.id;
if (!messageId) throw new Error("Klaviyo did not return a campaign message ID.");

await klaviyo("/campaign-message-assign-template/", {
  method: "POST",
  body: JSON.stringify({
    data: {
      type: "campaign-message",
      id: messageId,
      relationships: {
        template: { data: { type: "template", id: templateId } },
      },
    },
  }),
});

console.log(JSON.stringify({
  status: "draft_created",
  campaignId: campaign.data.id,
  messageId,
  templateId,
  audienceId: listId,
  name: campaign.data.attributes?.definition?.name,
}, null, 2));
