import React, { useState } from "react";
import { Alert, Button, Card, Col, Form, Row } from "react-bootstrap";

const NEWSLETTER_API_URL =
  process.env.REACT_APP_NEWSLETTER_API_URL?.trim() ||
  "https://api.faithhomerestoration.org/newsletter/subscribe";

export default function MarketingSignup() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState({ type: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "", message: "" });

    setSubmitting(true);

    try {
      const response = await fetch(NEWSLETTER_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, website }),
      });

      if (!response.ok) {
        throw new Error("Newsletter subscription request failed");
      }

      setEmail("");
      setWebsite("");
      setStatus({
        type: "success",
        message:
          "Thank you! Please check your email to confirm your subscription.",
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
    <section
      className="py-5 bg-white border-top"
      aria-labelledby="updates-heading"
    >
      <Card className="border-0 bg-dark text-white shadow rounded-4 overflow-hidden">
        <Card.Body className="p-4 p-lg-5">
          <Row className="align-items-center g-4">
            <Col lg={5}>
              <div className="text-uppercase small fw-semibold text-warning mb-2">
                Stay Connected
              </div>
              <h2 id="updates-heading" className="fw-bold">
                Stay connected with Faith Home
              </h2>
              <p className="text-white-50 mb-0">
                Stay up to date with all that’s happening at Faith Home
                Restoration—ministry news, prayer needs, events, and ways to get
                involved.
              </p>
            </Col>
            <Col lg={7}>
              <Form onSubmit={handleSubmit} noValidate>
                <Row className="g-3">
                  <Col xs={12}>
                    <Form.Label htmlFor="signup-email">
                      Email address
                    </Form.Label>
                    <Form.Control
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </Col>
                  <Form.Control
                    className="d-none"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                  <Col xs={12}>
                    <p className="small text-white-50 mt-2 mb-0">
                      You’ll receive a confirmation email. Your subscription is
                      not active until you confirm it.
                    </p>
                  </Col>
                  <Col
                    xs={12}
                    className="d-flex align-items-center gap-3 flex-wrap"
                  >
                    <Button
                      type="submit"
                      variant="warning"
                      disabled={submitting}
                    >
                      {submitting ? "Submitting…" : "Sign Me Up"}
                    </Button>
                    {status.message && (
                      <Alert
                        variant={status.type}
                        className="mb-0 py-2 px-3"
                        role="status"
                      >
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
