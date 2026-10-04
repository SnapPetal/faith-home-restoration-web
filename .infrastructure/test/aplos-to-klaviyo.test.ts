import {
  buildAplosHeaders,
  buildKlaviyoEventPayload,
  getContactEmail,
  getContributionCheckpoint,
  getContributionFormEmail,
  getRecurringFlag,
  normalizeAplosPrivateKey,
  selectDonorEmail,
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

  test("reads the donation form email from the contribution line contact", () => {
    expect(
      getContributionFormEmail({
        lines: [
          {
            contact: { email: "  donor@example.com  " },
          },
        ],
      }),
    ).toBe("donor@example.com");
  });

  test("uses the contribution line email before the Aplos contact email", () => {
    expect(
      selectDonorEmail(
        {
          lines: [
            {
              contact: {
                id: 9,
                email: "form-donor@example.com",
              },
            },
          ],
        },
        {
          id: 9,
          email: "contact-record@example.org",
          emails: [
            {
              address: "contact-record@example.org",
              is_primary: true,
            },
          ],
        },
      ),
    ).toBe("form-donor@example.com");
  });

  test("falls back to the Aplos contact email when the form email is missing or invalid", () => {
    const contact = {
      id: 9,
      email: "contact-record@example.org",
    };

    expect(
      selectDonorEmail(
        {
          lines: [{ contact: { email: "not-an-email" } }],
        },
        contact,
      ),
    ).toBe("contact-record@example.org");

    expect(selectDonorEmail({ lines: [{ contact: {} }] }, contact)).toBe(
      "contact-record@example.org",
    );

    expect(selectDonorEmail({ lines: [] }, contact)).toBe(
      "contact-record@example.org",
    );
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

  test("records a donation event without marketing consent or list membership", () => {
    const payload = buildKlaviyoEventPayload(
      {
        id: 10737538,
        amount: 50,
        date: "2026-09-12",
        deposit_transaction_id: 88001,
        is_recurring: true,
        lines: [
          {
            amount: 50,
            contact: {
              firstname: "Ada",
              lastname: "Lovelace",
            },
            purpose: {
              id: 4,
              name: "Restoration Appeal",
              fund: { id: 9, name: "General Fund" },
            },
          },
        ],
      },
      {
        id: 42,
        firstname: "Ada",
        lastname: "Lovelace",
        companyname: "Analytical Engines",
        phones: [{ telnum: "+15555550123", is_primary: true }],
      },
      "ada@example.com",
      "Faith Home Donation",
    );

    expect(payload).toEqual({
      data: {
        type: "event",
        attributes: {
          properties: {
            aplos_contribution_id: 10737538,
            transaction_id: 88001,
            amount: 50,
            value: 50,
            currency: "USD",
            donation_date: "2026-09-12",
            created_at: null,
            modified_at: null,
            aplos_event_time: "2026-09-12T12:00:00.000Z",
            source: "Aplos",
            campaign: "Restoration Appeal",
            purpose_names: ["Restoration Appeal"],
            fund: "General Fund",
            fund_names: ["General Fund"],
            recurring: true,
            line_items: [
              {
                amount: 50,
                purpose: "Restoration Appeal",
                fund: "General Fund",
                note: null,
                is_non_tax_deductible: false,
                non_tax_deductible_amount: 0,
              },
            ],
          },
          value: 50,
          value_currency: "USD",
          unique_id: "10737538",
          metric: {
            data: {
              type: "metric",
              attributes: { name: "Faith Home Donation" },
            },
          },
          profile: {
            data: {
              type: "profile",
              attributes: {
                email: "ada@example.com",
                first_name: "Ada",
                last_name: "Lovelace",
                organization: "Analytical Engines",
                phone_number: "+15555550123",
              },
            },
          },
        },
      },
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("profile-subscription");
    expect(serialized).not.toContain("SUBSCRIBED");
    expect(serialized).not.toContain("WCLiLQ");
  });

  test("leaves recurring unset when Aplos does not provide a recurring flag", () => {
    expect(getRecurringFlag({})).toBeNull();
    expect(
      getRecurringFlag({ recurring: { id: 7, frequency: "monthly" } }),
    ).toBe(true);
    expect(getRecurringFlag({ is_recurring: false })).toBe(false);
  });
});
