import { buildNewsletterSubscriptionPayload } from "../lambda/newsletter-subscribe";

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
