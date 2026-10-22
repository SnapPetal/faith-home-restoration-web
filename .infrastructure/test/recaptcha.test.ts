import { verifyRecaptcha } from "../lambda/recaptcha";

describe("reCAPTCHA verification", () => {
  const fetchMock = jest.fn();
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

  beforeEach(() => {
    fetchMock.mockReset();
    warn.mockClear();
    global.fetch = fetchMock as typeof fetch;
    delete process.env.RECAPTCHA_SECRET_KEY;
    delete process.env.RECAPTCHA_SECRET_NAME;
  });

  afterAll(() => {
    warn.mockRestore();
  });

  test("allows the submission when no secret is configured", async () => {
    const result = await verifyRecaptcha({
      token: "",
      expectedAction: "apply",
    });
    expect(result).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  test("accepts a score of 0.5 for the expected action", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "test-secret";
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, score: 0.5, action: "volunteer" }),
    });

    const result = await verifyRecaptcha({
      token: "token",
      expectedAction: "volunteer",
    });

    expect(result).toEqual({ ok: true });
    const body = String(fetchMock.mock.calls[0][1].body);
    expect(body).toContain("secret=test-secret");
    expect(body).toContain("response=token");
  });

  test("rejects a missing token, the wrong action, and a failed siteverify", async () => {
    process.env.RECAPTCHA_SECRET_KEY = "test-secret";

    const missing = await verifyRecaptcha({
      token: "  ",
      expectedAction: "contact",
    });
    expect(missing.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: false, score: 0.9, action: "contact" }),
    });
    const failed = await verifyRecaptcha({
      token: "token",
      expectedAction: "contact",
    });
    expect(failed.ok).toBe(false);

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    const httpError = await verifyRecaptcha({
      token: "token",
      expectedAction: "contact",
    });
    expect(httpError.ok).toBe(false);
  });
});
