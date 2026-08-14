import React, { useState } from "react";
import { Alert, Button, Card, Col, Form, Row } from "react-bootstrap";

const KLAVIYO_PUBLIC_API_KEY =
  process.env.REACT_APP_KLAVIYO_PUBLIC_API_KEY?.trim();
const KLAVIYO_LIST_ID =
  process.env.REACT_APP_KLAVIYO_LIST_ID?.trim() || "WCLiLQ";

function normalizePhoneNumber(value) {
  return value.trim().replace(/[\s().-]/g, "");
}

function buildSubscriptions({ email, sms }) {
  const subscriptions = {};

  if (email) {
    subscriptions.email = {
      marketing: { consent: "SUBSCRIBED" },
    };
  }

  if (sms) {
    subscriptions.sms = {
      marketing: { consent: "SUBSCRIBED" },
    };
  }

  return subscriptions;
}

export default function MarketingSignup() {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [emailOptIn, setEmailOptIn] = useState(true);
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "", message: "" });

    if (!emailOptIn && !smsOptIn) {
      setStatus({
        type: "danger",
        message: "Please choose email updates, text updates, or both.",
      });
      return;
    }

    if (!KLAVIYO_PUBLIC_API_KEY) {
      setStatus({
        type: "danger",
        message: "This signup form is not configured yet. Please contact us directly.",
      });
      return;
    }

    if (smsOptIn && !phone.trim()) {
      setStatus({
        type: "danger",
        message: "Please enter a phone number when opting in to text updates.",
      });
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone);
    const profile = {
      type: "profile",
      attributes: {
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(smsOptIn ? { phone_number: normalizedPhone } : {}),
        subscriptions: buildSubscriptions({ email: emailOptIn, sms: smsOptIn }),
      },
    };

    setSubmitting(true);

    try {
      const response = await fetch(
        `https://a.klaviyo.com/client/subscriptions?company_id=${encodeURIComponent(KLAVIYO_PUBLIC_API_KEY)}`,
        {
          method: "POST",
          headers: {
            Accept: "application/vnd.api+json",
            "Content-Type": "application/vnd.api+json",
            revision: "2026-07-15",
          },
          body: JSON.stringify({
            data: {
              type: "profile-subscription-bulk-create-job",
              attributes: {
                custom_source: "Faith Home Restoration website signup form",
                profiles: { data: [profile] },
              },
              relationships: {
                list: {
                  data: { type: "list", id: KLAVIYO_LIST_ID },
                },
              },
            },
          }),
        },
      );

      if (!response.ok) {
        throw new Error("Klaviyo subscription request failed");
      }

      setEmail("");
      setPhone("");
      setStatus({
        type: "success",
        message:
          "Thank you! Please check your email or phone and complete the confirmation step to finish subscribing.",
      });
    } catch {
      setStatus({
        type: "danger",
        message:
          "We could not process your signup. Please check your information and try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="py-5 bg-white border-top" aria-labelledby="updates-heading">
      <Card className="border-0 bg-dark text-white shadow-sm">
        <Card.Body className="p-4 p-lg-5">
          <Row className="align-items-center g-4">
            <Col lg={5}>
              <div className="text-uppercase small fw-semibold text-warning mb-2">
                Stay Connected
              </div>
              <h2 id="updates-heading" className="fw-bold">
                Receive Faith Home updates
              </h2>
              <p className="text-white-50 mb-0">
                Choose the ways you would like to hear about ministry news,
                prayer needs, and opportunities to help.
              </p>
            </Col>
            <Col lg={7}>
              <Form onSubmit={handleSubmit} noValidate>
                <Row className="g-3">
                  <Col md={emailOptIn && smsOptIn ? 6 : 12}>
                    <Form.Label htmlFor="signup-email">Email address</Form.Label>
                    <Form.Control
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      required={emailOptIn}
                    />
                  </Col>
                  {smsOptIn && (
                    <Col md={6}>
                      <Form.Label htmlFor="signup-phone">Mobile number</Form.Label>
                      <Form.Control
                        id="signup-phone"
                        type="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="+15551234567"
                        required
                        aria-describedby="signup-phone-help"
                      />
                      <Form.Text id="signup-phone-help" className="text-white-50">
                        Include your country code.
                      </Form.Text>
                    </Col>
                  )}
                  <Col xs={12}>
                    <Form.Check
                      id="signup-email-opt-in"
                      type="checkbox"
                      checked={emailOptIn}
                      onChange={(event) => setEmailOptIn(event.target.checked)}
                      label="I agree to receive Faith Home marketing emails."
                    />
                    <Form.Check
                      id="signup-sms-opt-in"
                      type="checkbox"
                      checked={smsOptIn}
                      onChange={(event) => setSmsOptIn(event.target.checked)}
                      label="I agree to receive Faith Home marketing text messages. Message and data rates may apply. Reply STOP to unsubscribe."
                    />
                    <p className="small text-white-50 mt-2 mb-0">
                      You will receive a confirmation message for each channel
                      selected. Your subscription is not active until you
                      confirm it.
                    </p>
                  </Col>
                  <Col xs={12} className="d-flex align-items-center gap-3 flex-wrap">
                    <Button type="submit" variant="warning" disabled={submitting}>
                      {submitting ? "Submitting…" : "Sign Me Up"}
                    </Button>
                    {status.message && (
                      <Alert variant={status.type} className="mb-0 py-2 px-3" role="status">
                        {status.message}
                      </Alert>
                    )}
                  </Col>
                </Row>
              </Form>
            </Col>
          </Row>
        </Card.Body>
      </Card>
    </section>
  );
}
