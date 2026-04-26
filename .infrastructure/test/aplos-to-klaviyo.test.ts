import {
  buildAplosHeaders,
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
});
