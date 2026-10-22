import { SESv2Client } from "@aws-sdk/client-sesv2";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import {
  applicantEmail,
  formatSubmissionText,
  formFromPath,
  handler,
  parseAnswers,
  validateAnswers,
} from "../lambda/form-submit";
import intakeForms = require("../lambda/intake-forms.json");

jest.mock("@aws-sdk/client-dynamodb", () => ({
  DynamoDBClient: jest.fn(() => ({})),
}));

jest.mock("@aws-sdk/lib-dynamodb", () => ({
  DynamoDBDocumentClient: {
    from: jest.fn(() => ({
      send: jest.fn().mockResolvedValue({}),
    })),
  },
  PutCommand: jest.fn((input: unknown) => ({ input })),
}));

jest.mock("@aws-sdk/client-sesv2", () => ({
  SESv2Client: jest.fn(() => ({
    send: jest.fn().mockResolvedValue({ MessageId: "ok" }),
  })),
  SendEmailCommand: jest.fn((input: unknown) => ({ input })),
}));

const forms = (
  intakeForms as {
    forms: Array<{
      id: string;
      sections: Array<{
        fields: Array<{ name: string; label: string; required?: boolean }>;
      }>;
    }>;
  }
).forms;

function sesSend(): jest.Mock {
  return (SESv2Client as unknown as jest.Mock).mock.results[0].value
    .send as jest.Mock;
}

function ddbSend(): jest.Mock {
  return (DynamoDBDocumentClient.from as unknown as jest.Mock).mock.results[0]
    .value.send as jest.Mock;
}

function applyForm() {
  const form = formFromPath("/forms/apply");
  if (!form) throw new Error("missing apply form");
  return form;
}

function validApplication(overrides: Record<string, string> = {}) {
  return {
    firstName: "Jane",
    lastName: "Doe",
    address: "100 Main St",
    city: "Cedar Park",
    state: "TX",
    phone: "(512) 555-0100",
    email: "Jane.Doe@example.com",
    signature: "Jane Doe",
    signatureDate: "2026-10-22",
    spiritualJourney: "I am looking for a safe home and a new start.",
    ...overrides,
  };
}

describe("form submission parsing", () => {
  test("routes each public form and parses htmx bodies", () => {
    expect(formFromPath("/forms/apply")?.id).toBe("apply");
    expect(formFromPath("/forms/contact")?.id).toBe("contact");
    expect(formFromPath("/forms/volunteer")?.id).toBe("volunteer");
    expect(formFromPath("/newsletter/subscribe")).toBeUndefined();

    expect(
      parseAnswers(
        "firstName=Jane&lastName=Doe&workBarriers=Transportation&workBarriers=Education&website=",
        "application/x-www-form-urlencoded",
      ),
    ).toEqual({
      honeypot: "",
      recaptchaToken: "",
      answers: {
        firstName: "Jane",
        lastName: "Doe",
        workBarriers: ["Transportation", "Education"],
      },
    });
    expect(
      parseAnswers(
        "email=jane%40example.com&recaptchaToken=token-1&website=",
        "application/x-www-form-urlencoded",
      ).recaptchaToken,
    ).toBe("token-1");
  });

  test("requires the application contact fields and keeps every question", () => {
    const form = applyForm();
    const invalid = validateAnswers(form, { email: "not-an-email" });
    expect(invalid.ok).toBe(false);

    const valid = validateAnswers(
      form,
      validApplication({ ssn: "123-45-6789" }),
    );
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    expect(applicantEmail(form, valid.answers)).toBe("jane.doe@example.com");

    const text = formatSubmissionText(
      form,
      valid.answers,
      "2026-10-22T17:00:00.000Z",
      "submission-1",
    );
    for (const section of form.sections) {
      for (const field of section.fields) {
        expect(text).toContain(field.label);
      }
    }
    expect(text).toContain("Social Security #: 123-45-6789");
    expect(text).toContain("I am looking for a safe home and a new start.");
    expect(text).toContain("Employer: —");
    expect(text).toContain("Nonprofit Corporation");
    expect(text).not.toContain("Restortion");
    expect(text).not.toContain("Non-Profile");
  });

  test("rejects a partial Social Security number", () => {
    const result = validateAnswers(
      applyForm(),
      validApplication({ ssn: "123" }),
    );
    expect(result.ok).toBe(false);
  });
});

describe("form submission handler", () => {
  beforeEach(() => {
    process.env.FORM_SUBMISSIONS_TABLE_NAME = "faith-home-form-submissions";
    process.env.FORM_FROM_EMAIL =
      "Faith Home Restoration <noreply@faithhomerestoration.org>";
    process.env.APPLICATION_TO_EMAILS = "amycrawford@faithhomerestoration.org";
    process.env.CONTACT_TO_EMAILS =
      "amycrawford@faithhomerestoration.org,board@faithhomerestoration.org";
    process.env.VOLUNTEER_TO_EMAILS = "board@faithhomerestoration.org";
    process.env.STAFF_REPLY_TO_EMAIL = "amycrawford@faithhomerestoration.org";
    delete process.env.RECAPTCHA_SECRET_KEY;
    delete process.env.RECAPTCHA_SECRET_NAME;
    sesSend().mockReset();
    sesSend().mockResolvedValue({ MessageId: "ok" });
    ddbSend().mockReset();
    ddbSend().mockResolvedValue({});
  });

  test("emails Amy the full application, confirms the applicant, and stores a backup", async () => {
    const response = await handler({
      path: "/forms/apply",
      headers: {
        origin: "https://www.faithhomerestoration.org",
        "content-type": "application/json",
        "HX-Request": "true",
      },
      body: JSON.stringify(
        validApplication({
          ssn: "123-45-6789",
          recoverySupports: ["AA", "Celebrate Recovery"] as unknown as string,
        }),
      ),
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toBe("text/html; charset=utf-8");
    expect(response.body).toContain("alert-success");
    expect(response.body).toContain("Amy Crawford");
    expect(ddbSend()).toHaveBeenCalledTimes(1);
    const stored = ddbSend().mock.calls[0][0].input;
    expect(stored.TableName).toBe("faith-home-form-submissions");
    expect(stored.Item.pk).toBe("apply");
    expect(stored.Item.applicantEmail).toBe("jane.doe@example.com");
    expect(JSON.parse(stored.Item.answersJson).ssn).toBe("123-45-6789");

    expect(sesSend()).toHaveBeenCalledTimes(2);
    const staff = sesSend().mock.calls[0][0].input;
    const confirmation = sesSend().mock.calls[1][0].input;
    expect(staff.Destination.ToAddresses).toEqual([
      "amycrawford@faithhomerestoration.org",
    ]);
    expect(staff.ReplyToAddresses).toEqual(["jane.doe@example.com"]);
    expect(staff.Content.Simple.Body.Text.Data).toContain(
      "Social Security #: 123-45-6789",
    );
    expect(staff.Content.Simple.Body.Text.Data).toContain(
      "Do you have a personal relationship with Jesus Christ?: —",
    );
    expect(staff.Content.Simple.Body.Html.Data).toContain("Jane");
    expect(confirmation.Destination.ToAddresses).toEqual([
      "jane.doe@example.com",
    ]);
    expect(confirmation.ReplyToAddresses).toEqual([
      "amycrawford@faithhomerestoration.org",
    ]);
    expect(confirmation.Content.Simple.Subject.Data).toContain("application");
    expect(confirmation.Content.Simple.Body.Text.Data).not.toContain(
      "123-45-6789",
    );
  });

  test("emails the board and Amy for contact, and only the board for volunteer", async () => {
    const contact = await handler({
      path: "/forms/contact",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Sam Rivera",
        email: "sam@example.com",
        message: "I would like to ask about visiting.",
      }),
    });
    expect(contact.statusCode).toBe(200);
    expect(JSON.parse(contact.body).ok).toBe(true);
    expect(sesSend().mock.calls[0][0].input.Destination.ToAddresses).toEqual([
      "amycrawford@faithhomerestoration.org",
      "board@faithhomerestoration.org",
    ]);
    expect(sesSend().mock.calls[0][0].input.ReplyToAddresses).toEqual([
      "sam@example.com",
    ]);

    sesSend().mockClear();
    const volunteer = await handler({
      path: "/forms/volunteer",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "name=Sam+Rivera&email=sam%40example.com&phone=512-555-0199&roles=Prayer&roles=Other&otherRole=Painting&website=",
    });
    expect(volunteer.statusCode).toBe(200);
    const staff = sesSend().mock.calls[0][0].input;
    expect(staff.Destination.ToAddresses).toEqual([
      "board@faithhomerestoration.org",
    ]);
    expect(staff.Content.Simple.Body.Text.Data).toContain("Prayer, Other");
    expect(staff.Content.Simple.Body.Text.Data).toContain("Painting");
    const confirmation = sesSend().mock.calls[1][0].input;
    expect(confirmation.ReplyToAddresses).toEqual([
      "board@faithhomerestoration.org",
    ]);
    expect(confirmation.Content.Simple.Body.Text.Data).toContain(
      "The Faith Home board",
    );
    expect(confirmation.Content.Simple.Body.Text.Data).not.toContain(
      "amycrawford@faithhomerestoration.org",
    );
  });

  test("accepts honeypot submissions without storing or emailing them", async () => {
    const response = await handler({
      path: "/forms/apply",
      headers: { "HX-Request": "true" },
      body: JSON.stringify({
        ...validApplication(),
        website: "https://spam.example",
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("alert-success");
    expect(sesSend()).not.toHaveBeenCalled();
    expect(ddbSend()).not.toHaveBeenCalled();
  });

  test("does not email when validation fails or the staff email fails", async () => {
    const invalid = await handler({
      path: "/forms/apply",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validApplication({ email: "nope" })),
    });
    expect(invalid.statusCode).toBe(400);
    expect(JSON.parse(invalid.body).error).toContain("valid email");
    expect(sesSend()).not.toHaveBeenCalled();
    expect(ddbSend()).not.toHaveBeenCalled();

    ddbSend().mockResolvedValueOnce({});
    sesSend().mockRejectedValueOnce(new Error("ses down"));
    const failed = await handler({
      path: "/forms/contact",
      headers: { "HX-Request": "true", "content-type": "application/json" },
      body: JSON.stringify({
        name: "Sam Rivera",
        email: "sam@example.com",
        message: "Hello",
      }),
    });
    expect(failed.statusCode).toBe(502);
    expect(failed.body).toContain("could not send");
    expect(ddbSend()).toHaveBeenCalledTimes(1);
  });

  test("checks the reCAPTCHA action and score when the secret is configured", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "test-secret";
    const fetchMock = jest.fn();
    global.fetch = fetchMock as typeof fetch;

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, score: 0.4, action: "apply" }),
    });
    const lowScore = await handler({
      path: "/forms/apply",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validApplication(),
        recaptchaToken: "low-score-token",
      }),
    });
    expect(lowScore.statusCode).toBe(400);
    expect(JSON.parse(lowScore.body).error).toContain("could not confirm");
    expect(ddbSend()).not.toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://www.google.com/recaptcha/api/siteverify",
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, score: 0.9, action: "contact" }),
    });
    const wrongAction = await handler({
      path: "/forms/apply",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validApplication(),
        recaptchaToken: "wrong-action-token",
      }),
    });
    expect(wrongAction.statusCode).toBe(400);
    expect(ddbSend()).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, score: 0.5, action: "apply" }),
    });
    const accepted = await handler({
      path: "/forms/apply",
      headers: { "content-type": "application/json", "HX-Request": "true" },
      body: JSON.stringify({
        ...validApplication(),
        recaptchaToken: "passing-token",
      }),
    });
    expect(accepted.statusCode).toBe(200);
    const stored = JSON.parse(
      ddbSend().mock.calls[0][0].input.Item.answersJson,
    );
    expect(stored.recaptchaToken).toBeUndefined();
    expect(
      sesSend().mock.calls[0][0].input.Content.Simple.Body.Text.Data,
    ).not.toContain("passing-token");
  });
});
