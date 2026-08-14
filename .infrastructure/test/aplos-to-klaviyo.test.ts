import {
  buildAplosHeaders,
  buildKlaviyoEventPayload,
  buildKlaviyoSubscriptionPayload,
  getContactEmail,
  getContributionCheckpoint,
  normalizeAplosPrivateKey,
} from "../lambda/aplos-to-klaviyo";

describe("Aplos to Klaviyo Lambda helpers", () => {
  test("builds Aplos authorization header using documented Bearer colon format", () => {
    expect(buildAplosHeaders("token-value", "1234")).toEqual({
      Authorization: "Bearer: token-value",
      Accept: "application/json",
      "aplos-account-id": "1234",
    });
  });

  test("wraps raw base64 PKCS8 private keys in PEM armor", () => {
    const normalized = normalizeAplosPrivateKey("YWJjZGVm");

    expect(normalized).toBe(
      [
        "-----BEGIN PRIVATE KEY-----",
        "YWJjZGVm",
        "-----END PRIVATE KEY-----",
      ].join("\n"),
    );
  });

  test("preserves existing PEM private keys while normalizing escaped newlines", () => {
    const normalized = normalizeAplosPrivateKey(
      "-----BEGIN PRIVATE KEY-----\\nYWJjZGVm\\n-----END PRIVATE KEY-----",
    );

    expect(normalized).toBe(
      [
        "-----BEGIN PRIVATE KEY-----",
        "YWJjZGVm",
        "-----END PRIVATE KEY-----",
      ].join("\n"),
    );
  });

  test("uses modified timestamps before created timestamps for sync checkpoints", () => {
    expect(
      getContributionCheckpoint({
        created: "2026-04-04T16:07:17.284+0000",
        modified: "2026-04-05T10:30:00.000+0000",
      }),
    ).toBe("2026-04-05T10:30:00.000Z");
  });

  test("falls back to created timestamps for sync checkpoints", () => {
    expect(
      getContributionCheckpoint({
        created: "2026-04-04T16:07:17.284+0000",
      }),
    ).toBe("2026-04-04T16:07:17.284Z");
  });

  test("uses alternate Aplos contact email addresses when top-level email is missing", () => {
    expect(
      getContactEmail(
        {
          id: 1,
          emails: [
            {
              name: "Other",
              address: "other@example.com",
              is_primary: false,
            },
          ],
        },
        "",
      ),
    ).toBe("other@example.com");
  });

  test("prefers primary Aplos contact email addresses", () => {
    expect(
      getContactEmail({
        id: 1,
        emails: [
          {
            name: "Other",
            address: "other@example.com",
            is_primary: false,
          },
          {
            name: "Home",
            address: "primary@example.com",
            is_primary: true,
          },
        ],
      }),
    ).toBe("primary@example.com");
  });

  test("preserves Aplos event time as a property without backdating Klaviyo event time", () => {
    const payload = buildKlaviyoEventPayload(
      {
        id: 10737538,
        amount: 309.26,
        date: "2026-04-24",
        created: "2026-04-24T11:59:39.349-0700",
        modified: "2026-04-24T11:59:39.349-0700",
        lines: [
          {
            amount: 309.26,
            contact: {
              firstname: "Patti",
              lastname: "Turner",
            },
          },
        ],
      },
      null,
      "patti@example.com",
      "Faith Home Donation",
    );

    const attributes = (
      payload as {
        data: {
          attributes: {
            time?: string;
            properties: {
              aplos_event_time: string | null;
              donation_date: string | null;
            };
          };
        };
      }
    ).data.attributes;
    expect(attributes.time).toBeUndefined();
    expect(attributes.properties.aplos_event_time).toBe(
      "2026-04-24T18:59:39.349Z",
    );
    expect(attributes.properties.donation_date).toBe("2026-04-24");
  });

  test("builds a Klaviyo email subscription payload for the marketing list", () => {
    expect(buildKlaviyoSubscriptionPayload("donor@example.com", "WCLiLQ"))
      .toEqual({
        data: {
          type: "profile-subscription-bulk-create-job",
          attributes: {
            custom_source: "Faith Home Restoration donation form",
            profiles: {
              data: [
                {
                  type: "profile",
                  attributes: {
                    email: "donor@example.com",
                    subscriptions: {
                      email: {
                        marketing: { consent: "SUBSCRIBED" },
                      },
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
  });
});
