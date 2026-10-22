import {
  buildNewsletterSubscriptionPayload,
  handler,
  htmxRequestHeaders,
  isHtmxRequest,
  parseSubscriptionBody,
} from "../lambda/newsletter-subscribe";

describe("newsletter subscribe payload", () => {
  test("subscribes the address to Email Subscribers and does not record a donation", () => {
    const payload = buildNewsletterSubscriptionPayload(
      "reader@example.com",
      "WCLiLQ",
    );

    expect(payload).toEqual({
      data: {
        type: "profile-subscription-bulk-create-job",
        attributes: {
          custom_source: "Faith Home Restoration website updates signup",
          profiles: {
            data: [
              {
                type: "profile",
                attributes: {
                  email: "reader@example.com",
                  subscriptions: {
                    email: { marketing: { consent: "SUBSCRIBED" } },
                  },
                },
              },
            ],
          },
        },
        relationships: {
          list: { data: { type: "list", id: "WCLiLQ" } },
        },
      },
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("Faith Home Donation");
    expect(serialized).not.toContain("aplos_contribution_id");
  });
});

describe("newsletter subscribe handler", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    process.env.KLAVIYO_API_KEY = "pk_test";
    process.env.KLAVIYO_MARKETING_LIST_ID = "WCLiLQ";
    delete process.env.RECAPTCHA_SECRET_KEY;
    delete process.env.RECAPTCHA_SECRET_NAME;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 202 });
    global.fetch = fetchMock as typeof fetch;
  });

  test("parses htmx form bodies and JSON bodies", () => {
    expect(
      parseSubscriptionBody(
        "email=reader%40example.com&website=",
        "application/x-www-form-urlencoded",
      ),
    ).toEqual({
      email: "reader@example.com",
      website: "",
      recaptchaToken: "",
    });

    expect(
      parseSubscriptionBody(
        JSON.stringify({ email: "reader@example.com", website: "" }),
        "application/json",
      ),
    ).toEqual({ email: "reader@example.com", website: "" });
  });

  test("detects the HX-Request header case-insensitively", () => {
    expect(isHtmxRequest({ "HX-Request": "true" })).toBe(true);
    expect(isHtmxRequest({ "hx-request": "true" })).toBe(true);
    expect(isHtmxRequest({ "HX-Request": "false" })).toBe(false);
    expect(isHtmxRequest({})).toBe(false);
  });

  test("returns JSON for callers that are not htmx", async () => {
    const response = await handler({
      headers: {
        origin: "https://www.faithhomerestoration.org",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "Reader@Example.com" }),
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(response.body)).toEqual({
      ok: true,
      message: "Please check your email to confirm your subscription.",
    });
    expect(response.headers["Access-Control-Allow-Origin"]).toBe(
      "https://www.faithhomerestoration.org",
    );
    for (const header of htmxRequestHeaders) {
      expect(response.headers["Access-Control-Allow-Headers"]).toContain(
        header,
      );
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("returns an HTML snippet for htmx requests", async () => {
    const response = await handler({
      headers: {
        origin: "https://faithhomerestoration.org",
        "content-type": "application/x-www-form-urlencoded",
        "HX-Request": "true",
      },
      body: "email=reader%40example.com&website=",
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toBe("text/html; charset=utf-8");
    expect(response.body).toContain("alert-success");
    expect(response.body).toContain(
      "Thank you! Please check your email to confirm your subscription.",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("keeps validation and failure messages in both response formats", async () => {
    const invalid = await handler({
      headers: { "HX-Request": "true", "content-type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.body).toContain("Please provide a valid email address.");
    expect(fetchMock).not.toHaveBeenCalled();

    const invalidJson = await handler({
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "" }),
    });
    expect(invalidJson.statusCode).toBe(400);
    expect(JSON.parse(invalidJson.body)).toEqual({
      error: "Please provide a valid email address.",
    });

    fetchMock.mockResolvedValueOnce({ ok: false, status: 400 });
    const failed = await handler({
      headers: { "HX-Request": "true" },
      body: JSON.stringify({ email: "reader@example.com" }),
    });
    expect(failed.statusCode).toBe(502);
    expect(failed.body).toContain(
      "We could not process your signup right now.",
    );
  });

  test("accepts honeypot submissions without calling Klaviyo", async () => {
    const response = await handler({
      headers: { "HX-Request": "true" },
      body: JSON.stringify({
        email: "bot@example.com",
        website: "https://spam.example",
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("alert-success");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects a newsletter signup when reCAPTCHA score is below 0.5", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "test-secret";
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes("siteverify")) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            score: 0.2,
            action: "newsletter",
          }),
        };
      }
      return { ok: true, status: 202 };
    });

    const response = await handler({
      headers: { "HX-Request": "true", "content-type": "application/json" },
      body: JSON.stringify({
        email: "reader@example.com",
        recaptchaToken: "low-score-token",
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.body).toContain("could not confirm");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("siteverify");
  });
});
