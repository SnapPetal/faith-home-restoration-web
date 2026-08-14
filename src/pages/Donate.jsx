import React from "react";
import { Container, Row, Col, Card, Button, ListGroup } from "react-bootstrap";
import AplosDonationButton from "../components/AplosDonationButton";

const essentials = [
  "Cleaning supplies such as trash bags, toilet paper, and paper towels",
  "Food items including meat, coffee, vegetables, and canned goods",
  "Women’s clothing and shoes",
  "Women’s hygiene items",
  "HEB or Walmart gift cards for personal needs",
];

export default function Donate() {
  return (
    <>
      <section className="py-5 bg-white border-bottom">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={7}>
              <div className="text-uppercase small fw-semibold text-success mb-2">
                Give With Purpose
              </div>
              <h1 className="display-4 fw-bold mb-4">
                Help Women Rebuild Their Lives
              </h1>
              <p className="lead text-secondary mb-4">
                Every gift supports Christ-centered recovery by helping provide
                housing, essentials, spiritual care, and practical support for
                women beginning a new chapter.
              </p>
              <div className="d-flex gap-3 flex-wrap mb-4">
                <AplosDonationButton
                  variant="success"
                  size="lg"
                  className="fw-semibold"
                >
                  Donate Now
                </AplosDonationButton>
                <Button
                  href="mailto:board@faithhomerestoration.org?subject=Donation%20Questions"
                  variant="outline-secondary"
                  size="lg"
                >
                  Ask a Question
                </Button>
              </div>
              <p className="mb-0 text-muted fw-semibold">
                Approximate monthly support per resident: $750
              </p>
            </Col>
            <Col lg={5}>
              <img
                src="/images/house.jpg"
                alt="Faith Home Restoration home"
                className="img-fluid rounded-4 shadow"
              />
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5" style={{ backgroundColor: "#f5f1e8" }}>
        <Container>
          <Row className="g-4">
            <Col lg={4}>
              <Card className="h-100 border-0 shadow-sm">
                <Card.Body className="p-4 text-center">
                  <div className="text-success mb-3">
                    <i className="bi bi-house-heart-fill fs-1"></i>
                  </div>
                  <h3 className="fw-bold mb-3">$750 / Month</h3>
                  <p className="text-secondary mb-0">
                    The approximate cost to support one resident each month as
                    she works toward stability and restoration.
                  </p>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={4}>
              <Card className="h-100 border-0 shadow-sm">
                <Card.Body className="p-4 text-center">
                  <div className="text-success mb-3">
                    <i className="bi bi-heart-fill fs-1"></i>
                  </div>
                  <h3 className="fw-bold mb-3">Sponsor a Resident</h3>
                  <p className="text-secondary mb-0">
                    Full or partial sponsorship can help cover housing,
                    necessities, and support for women who need a safe place to
                    begin again.
                  </p>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={4}>
              <Card className="h-100 border-0 shadow-sm">
                <Card.Body className="p-4 text-center">
                  <div className="text-success mb-3">
                    <i className="bi bi-gift-fill fs-1"></i>
                  </div>
                  <h3 className="fw-bold mb-3">Give as Led</h3>
                  <p className="text-secondary mb-0">
                    Whether your gift is large or small, it helps meet real
                    needs and strengthens this ministry’s daily work.
                  </p>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-white">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={6}>
              <div className="text-uppercase small fw-semibold text-success mb-2">
                Why Giving Matters
              </div>
              <h2 className="fw-bold mb-4">Your Support Meets Real Needs</h2>
              <p className="lead mb-4">
                Donations help provide a safe home, utilities, food, personal
                care items, spiritual support, and the day-to-day care that
                allows women to focus on healing and growth.
              </p>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Housing and daily living</h5>
                  <p className="mb-0 text-secondary">
                    Gifts help cover the practical cost of keeping the home
                    running.
                  </p>
                </div>
              </div>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Scholarship assistance</h5>
                  <p className="mb-0 text-secondary">
                    Some women need partial or temporary full support while they
                    begin rebuilding their lives.
                  </p>
                </div>
              </div>
              <div className="d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Hope that lasts</h5>
                  <p className="mb-0 text-secondary">
                    Your giving supports both immediate needs and long-term
                    restoration.
                  </p>
                </div>
              </div>
            </Col>
            <Col lg={6}>
              <Card className="border-0 shadow rounded-4">
                <Card.Body className="p-4 p-lg-5">
                  <div className="text-uppercase small fw-semibold text-success mb-2">
                    Quick Giving
                  </div>
                  <h3 className="fw-bold mb-3">Ready to Support Faith Home?</h3>
                  <p className="text-secondary mb-4">
                    Online giving is the fastest way to support the ministry and
                    help meet current needs.
                  </p>
                  <div className="d-grid gap-3">
                    <AplosDonationButton variant="success" size="lg">
                      Give Online
                    </AplosDonationButton>
                    <Button
                      href="mailto:board@faithhomerestoration.org?subject=Sponsorship%20Inquiry"
                      variant="outline-secondary"
                      size="lg"
                    >
                      Ask About Sponsorship
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-light">
        <Container>
          <Row className="justify-content-center text-center mb-5">
            <Col lg={8}>
              <h2 className="fw-bold mb-3">Ongoing Needs</h2>
              <p className="lead text-secondary">
                Financial gifts are important, and practical donations are also
                a meaningful way to support the women in the home.
              </p>
            </Col>
          </Row>
          <Row className="g-4">
            <Col lg={7}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="p-4 p-lg-5">
                  <h3 className="fw-bold mb-4">Supplies and Essentials</h3>
                  <ListGroup variant="flush">
                    {essentials.map((item) => (
                      <ListGroup.Item key={item} className="px-0 py-3 border-0">
                        <i className="bi bi-check-circle-fill text-success me-2"></i>
                        {item}
                      </ListGroup.Item>
                    ))}
                  </ListGroup>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={5}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="p-4 p-lg-5 d-flex flex-column">
                  <h3 className="fw-bold mb-3">Questions About Item Donations?</h3>
                  <p className="text-secondary mb-4">
                    For large donations, drop-off coordination, or special
                    arrangements, contact the ministry directly.
                  </p>
                  <div className="mt-auto d-grid gap-3">
                    <Button
                      href="https://www.amazon.com/registries/gl/guest-view/2T4492AP2K133?ref_=cm_sw_r_cp_ud_ggr-subnav-share_BGMNK156RSBAS2MSR4XP_2"
                      target="_blank"
                      rel="noreferrer"
                      variant="warning"
                      size="lg"
                    >
                      Shop Our Amazon Wishlist
                    </Button>
                    <Button
                      href="mailto:board@faithhomerestoration.org?subject=Item%20Donation%20Inquiry"
                      variant="outline-secondary"
                      size="lg"
                    >
                      Contact Us About Donations
                    </Button>
                    <AplosDonationButton variant="success" size="lg">
                      Prefer to Give Online?
                    </AplosDonationButton>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
