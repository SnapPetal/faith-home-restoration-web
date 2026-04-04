import React from "react";
import { Container, Row, Col, Card, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import AplosDonationButton from "../components/AplosDonationButton";
import FacebookFeed from "../components/FacebookFeed";

const applicationUrl =
  "https://docs.google.com/document/d/1uw-jh1Z7SSRskY8ICMrtQlWHQonsvww6og8G48Wsbfg/edit?usp=sharing";

const supportItems = [
  {
    icon: "bi-heart-pulse-fill",
    title: "Spiritual Growth",
    text: "Daily prayer, Bible study, and Christ-centered encouragement for each woman in the home.",
  },
  {
    icon: "bi-house-heart-fill",
    title: "Stable Community",
    text: "A safe home with accountability, healthy relationships, and women walking the journey together.",
  },
  {
    icon: "bi-sunrise-fill",
    title: "Life Restoration",
    text: "Guidance with routines, responsibility, practical goals, and steps toward long-term independence.",
  },
];

export default function Home() {
  return (
    <>
      <section
        className="position-relative overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(rgba(21, 33, 25, 0.7), rgba(21, 33, 25, 0.78)), url('/images/house.jpg')",
          backgroundPosition: "center",
          backgroundSize: "cover",
          minHeight: "78vh",
        }}
      >
        <Container className="position-relative py-5">
          <Row
            className="align-items-center justify-content-center"
            style={{ minHeight: "78vh" }}
          >
            <Col xl={8} className="text-center text-white">
              <div className="text-uppercase small fw-semibold mb-3 tracking-wide">
                Faith Home Restoration
              </div>
              <h1 className="display-2 fw-bold mb-4">
                A Safe Place for Women to Begin Again
              </h1>
              <p className="lead fs-3 mb-4 mx-auto" style={{ maxWidth: "760px" }}>
                Faith Home Restoration is a Christ-centered recovery home
                helping women find healing, stability, and hope through faith,
                community, and practical support.
              </p>
              <div className="d-flex justify-content-center gap-3 flex-wrap mb-3">
                <Button
                  href={applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  variant="light"
                  size="lg"
                  className="px-4 py-3 fw-semibold"
                >
                  Apply for the Program
                </Button>
                <AplosDonationButton
                  variant="outline-light"
                  size="lg"
                  className="px-4 py-3 fw-semibold"
                >
                  Support a Resident
                </AplosDonationButton>
              </div>
              <p className="mb-0 text-white-50 fw-semibold">
                Christ-centered recovery, support, and hope
              </p>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-white">
        <Container>
          <Row className="justify-content-center text-center mb-5">
            <Col lg={8}>
              <h2 className="fw-bold mb-4">Who We Serve</h2>
              <p className="lead text-secondary">
                We serve women seeking freedom from addiction and a new
                foundation for life. Our home provides structure,
                encouragement, spiritual growth, and practical guidance in a
                safe and supportive environment.
              </p>
            </Col>
          </Row>

          <Row className="g-4">
            {supportItems.map((item) => (
              <Col key={item.title} md={4}>
                <Card className="h-100 border-0 shadow-sm">
                  <Card.Body className="p-4 text-center">
                    <div className="mb-3 text-success">
                      <i className={`bi ${item.icon} fs-1`}></i>
                    </div>
                    <Card.Title className="fw-bold mb-3">{item.title}</Card.Title>
                    <Card.Text className="text-secondary mb-0">
                      {item.text}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      <section className="py-5" style={{ backgroundColor: "#f5f1e8" }}>
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={6}>
              <img
                src="/images/house.jpg"
                alt="Faith Home Restoration house"
                className="img-fluid rounded-4 shadow"
              />
            </Col>
            <Col lg={6}>
              <div className="text-uppercase small fw-semibold text-success mb-2">
                How the Program Helps
              </div>
              <h2 className="fw-bold mb-4">A Christ-Centered Home for Healing</h2>
              <p className="lead mb-4">
                Women at Faith Home are welcomed into a place of safety,
                consistency, and care. Recovery is not only about leaving the
                past behind, but about building a new life with faith, support,
                and purpose.
              </p>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">A structured, supportive environment</h5>
                  <p className="mb-0 text-secondary">
                    Women live in community with accountability and steady
                    encouragement.
                  </p>
                </div>
              </div>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Faith-based restoration</h5>
                  <p className="mb-0 text-secondary">
                    Daily rhythms of prayer and biblical encouragement help each
                    resident grow spiritually.
                  </p>
                </div>
              </div>
              <div className="d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Practical next steps</h5>
                  <p className="mb-0 text-secondary">
                    Residents receive guidance toward stability, responsibility,
                    and independence.
                  </p>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-white">
        <Container>
          <Row className="justify-content-center mb-4 text-center">
            <Col lg={8}>
              <h2 className="fw-bold mb-3">A Story of Transformation</h2>
              <p className="lead text-secondary">
                Real healing happens when women are surrounded by faith, love,
                and truth.
              </p>
            </Col>
          </Row>
          <Row className="justify-content-center">
            <Col lg={10}>
              <Card className="border-0 shadow-sm rounded-4 overflow-hidden">
                <Card.Body className="p-4 p-lg-5">
                  <Row className="align-items-center">
                    <Col md={3} className="text-center mb-4 mb-md-0">
                      <img
                        src="/images/stacie.png"
                        alt="Testimonial from Stacie"
                        className="rounded-circle shadow-sm"
                        style={{
                          width: "132px",
                          height: "132px",
                          objectFit: "cover",
                        }}
                      />
                      <h5 className="fw-bold mt-3 mb-0">Stacie</h5>
                      <p className="text-muted mb-0">Resident</p>
                    </Col>
                    <Col md={9}>
                      <blockquote className="mb-4">
                        <p className="fs-5 fst-italic mb-3">
                          &ldquo;I have been at Faith Home for a year and a half,
                          and my life has changed so much for the better.
                          I&apos;ve developed a close relationship with the Lord,
                          more profound than I ever imagined.&rdquo;
                        </p>
                        <p className="text-secondary mb-0">
                          &ldquo;Being at Faith Home has allowed me to truly
                          understand what it means to have people in my life who
                          love me.&rdquo;
                        </p>
                      </blockquote>
                      <Button as={Link} to="/testimonials" variant="outline-success">
                        Read More Stories
                      </Button>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-dark text-white">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={7}>
              <div className="text-uppercase small fw-semibold text-warning mb-2">
                Support the Ministry
              </div>
              <h2 className="fw-bold mb-4">You Can Help Restore a Life</h2>
              <p className="lead mb-4 text-white-50">
                Each gift helps provide housing, daily essentials, spiritual
                care, and practical support for women rebuilding their lives.
              </p>
              <Row className="g-3 mb-4">
                <Col sm={4}>
                  <Card className="h-100 border-0 bg-white text-dark">
                    <Card.Body className="text-center">
                      <div className="fw-bold fs-3 text-success">$750</div>
                      <div className="small text-secondary">
                        Approximate monthly cost to support one resident
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col sm={4}>
                  <Card className="h-100 border-0 bg-white text-dark">
                    <Card.Body className="text-center">
                      <div className="fw-bold fs-3 text-success">Faithful Care</div>
                      <div className="small text-secondary">
                        Christ-centered ministry and recovery support
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col sm={4}>
                  <Card className="h-100 border-0 bg-white text-dark">
                    <Card.Body className="text-center">
                      <div className="fw-bold fs-3 text-success">Ongoing</div>
                      <div className="small text-secondary">
                        Need for supplies, scholarships, and prayer support
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
              <div className="d-flex gap-3 flex-wrap">
                <AplosDonationButton
                  variant="warning"
                  size="lg"
                  className="fw-semibold"
                >
                  Donate Now
                </AplosDonationButton>
                <Button as={Link} to="/donate" variant="outline-light" size="lg">
                  View Ongoing Needs
                </Button>
              </div>
            </Col>
            <Col lg={5}>
              <Card className="border-0 shadow rounded-4">
                <Card.Body className="p-4 p-lg-5">
                  <div className="text-uppercase small fw-semibold text-success mb-2">
                    Need Help?
                  </div>
                  <h3 className="fw-bold text-dark mb-3">
                    Looking for help or want to learn more?
                  </h3>
                  <p className="text-secondary mb-4">
                    Contact Faith Home Restoration or begin the application
                    process today.
                  </p>
                  <div className="d-grid gap-3">
                    <Button
                      href={applicationUrl}
                      target="_blank"
                      rel="noreferrer"
                      variant="success"
                      size="lg"
                    >
                      Start Application
                    </Button>
                    <Button
                      href="mailto:board@faithhomerestoration.org"
                      variant="outline-secondary"
                      size="lg"
                    >
                      Contact Us
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="bg-light py-5">
        <Container>
          <Row className="justify-content-center mb-4">
            <Col md={8} className="text-center">
              <h2 className="fw-bold mb-3">Stay Connected</h2>
              <p className="lead mb-4">
                Follow along for updates, encouragement, and ways to pray for
                this ministry.
              </p>
              <div className="d-flex justify-content-center gap-3 mb-4 flex-wrap">
                <Button
                  href="https://www.facebook.com/faithhomerestoration/"
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                  size="lg"
                  className="d-flex align-items-center gap-2"
                >
                  <i className="bi bi-facebook fs-5"></i>
                  <span>Follow on Facebook</span>
                </Button>
                <Button
                  href="https://www.instagram.com/faithhomerestoration/"
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="danger"
                  size="lg"
                  className="d-flex align-items-center gap-2"
                  style={{ backgroundColor: "#C9473D", borderColor: "#C9473D" }}
                >
                  <i className="bi bi-instagram fs-5"></i>
                  <span>Follow on Instagram</span>
                </Button>
              </div>
            </Col>
          </Row>
          <Row className="justify-content-center">
            <Col lg={12}>
              <FacebookFeed width={1000} height={800} />
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
