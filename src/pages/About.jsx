import React from "react";
import { Container, Row, Col, Card, Button } from "react-bootstrap";
import { Link } from "react-router-dom";

const applicationUrl =
  "https://docs.google.com/document/d/1uw-jh1Z7SSRskY8ICMrtQlWHQonsvww6og8G48Wsbfg/edit?usp=sharing";

const highlights = [
  {
    icon: "bi-shield-heart-fill",
    title: "Safe and Supportive",
    text: "We provide women with a place of stability, encouragement, and accountability as they begin again.",
  },
  {
    icon: "bi-book-half",
    title: "Christ-Centered",
    text: "Faith, prayer, and biblical truth are central to the restoration process at Faith Home.",
  },
  {
    icon: "bi-people-fill",
    title: "Practical and Personal",
    text: "Each resident is met with compassion, guidance, and help toward real-life goals and independence.",
  },
];

const historyItems = [
  {
    title: "A Ministry of Restoration",
    text: "Faith Home Restoration was created with a desire to offer women a safe place to heal, grow, and rebuild their lives.",
  },
  {
    title: "Built by Service and Support",
    text: "The ministry is sustained by committed volunteers who help with mentoring, prayer, transportation, computer support, resumes, and day-to-day encouragement.",
  },
  {
    title: "Focused on Restoration",
    text: "From the beginning, the goal has been to help each woman move toward responsibility, stability, and a renewed life grounded in Christ.",
  },
];

export default function About() {
  return (
    <>
      <section className="py-5 bg-white border-bottom">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={7}>
              <div className="text-uppercase small fw-semibold text-success mb-2">
                About the Ministry
              </div>
              <h1 className="display-4 fw-bold mb-4">
                A Home for Restoration, Hope, and New Beginnings
              </h1>
              <p className="lead text-secondary mb-4">
                Faith Home Restoration guides women through recovery with faith,
                compassion, and practical support. Our desire is to provide a
                safe home where women can heal, grow, and begin building a new
                future.
              </p>
              <div className="d-flex gap-3 flex-wrap">
                <Button
                  href={applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  variant="success"
                  size="lg"
                >
                  Start Application
                </Button>
                <Button as={Link} to="/donate" variant="outline-secondary" size="lg">
                  Support the Ministry
                </Button>
              </div>
            </Col>
            <Col lg={5}>
              <img
                src="/images/house.jpg"
                alt="Faith Home Restoration house"
                className="img-fluid rounded-4 shadow"
              />
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5" style={{ backgroundColor: "#f5f1e8" }}>
        <Container>
          <Row className="justify-content-center text-center mb-5">
            <Col lg={8}>
              <h2 className="fw-bold mb-4">Our Mission and Vision</h2>
              <p className="lead text-secondary">
                We exist to walk with women through restoration by sharing
                faith, strength, and hope. Our vision is to see women healed,
                equipped, and empowered to live as active, faithful members of
                their families, churches, and communities.
              </p>
            </Col>
          </Row>

          <Row className="g-4">
            {highlights.map((item) => (
              <Col key={item.title} md={4}>
                <Card className="h-100 border-0 shadow-sm">
                  <Card.Body className="p-4 text-center">
                    <div className="text-success mb-3">
                      <i className={`bi ${item.icon} fs-1`}></i>
                    </div>
                    <h4 className="fw-bold mb-3">{item.title}</h4>
                    <p className="text-secondary mb-0">{item.text}</p>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-white">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={5}>
              <Card className="border-0 shadow rounded-4 overflow-hidden h-100">
                <Row className="g-0 h-100">
                  <Col md={5}>
                    <img
                      src="/images/amy.png"
                      alt="Amy Crawford"
                      className="w-100 h-100"
                      style={{ objectFit: "cover", minHeight: "100%" }}
                    />
                  </Col>
                  <Col md={7}>
                    <Card.Body className="p-4">
                      <div className="text-uppercase small fw-semibold text-success mb-2">
                        Leadership
                      </div>
                      <h3 className="fw-bold mb-1">Amy Crawford</h3>
                      <p className="text-muted mb-3">
                        House Manager & Administrator
                      </p>
                      <p className="text-secondary">
                        Amy oversees the daily life of the home and serves women
                        with steady leadership, care, and practical support.
                      </p>
                      <div className="mb-2">
                        <i className="bi bi-telephone me-2 text-success"></i>
                        <span>(512) 552-3259</span>
                      </div>
                      <div>
                        <i className="bi bi-envelope me-2 text-success"></i>
                        <a
                          href="mailto:amycrawford@faithhomerestoration.org"
                          className="text-decoration-none"
                        >
                          amycrawford@faithhomerestoration.org
                        </a>
                      </div>
                    </Card.Body>
                  </Col>
                </Row>
              </Card>
            </Col>
            <Col lg={7}>
              <div className="text-uppercase small fw-semibold text-success mb-2">
                What We Value
              </div>
              <h2 className="fw-bold mb-4">Recovery That Reaches the Whole Life</h2>
              <p className="lead mb-4">
                Restoration is not only about breaking destructive patterns. It
                is also about learning how to live with faith, peace,
                responsibility, and renewed purpose.
              </p>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Spiritual encouragement</h5>
                  <p className="mb-0 text-secondary">
                    Daily opportunities for prayer, biblical truth, and growth
                    in Christ.
                  </p>
                </div>
              </div>
              <div className="mb-3 d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Personal accountability</h5>
                  <p className="mb-0 text-secondary">
                    A structured environment that helps women rebuild healthy
                    habits and rhythms.
                  </p>
                </div>
              </div>
              <div className="d-flex">
                <i className="bi bi-check2-circle text-success fs-4 me-3"></i>
                <div>
                  <h5 className="mb-1">Practical next steps</h5>
                  <p className="mb-0 text-secondary">
                    Support toward work, responsibility, and long-term
                    stability.
                  </p>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-light">
        <Container>
          <Row className="justify-content-center text-center mb-5">
            <Col lg={8}>
              <h2 className="fw-bold mb-3">Our Story</h2>
              <p className="lead text-secondary">
                Faith Home Restoration has grown through years of faithful
                service, volunteer support, and a continuing commitment to help
                women find hope in Christ.
              </p>
            </Col>
          </Row>
          <Row className="g-4">
            {historyItems.map((item) => (
              <Col key={item.title} md={4}>
                <Card className="h-100 border-0 shadow-sm">
                  <Card.Body className="p-4">
                    <h4 className="fw-bold mb-3">{item.title}</h4>
                    <p className="text-secondary mb-0">{item.text}</p>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-dark text-white">
        <Container>
          <Row className="justify-content-center text-center">
            <Col lg={8}>
              <h2 className="fw-bold mb-4">Connect With Faith Home Restoration</h2>
              <p className="lead text-white-50 mb-4">
                If you want to learn more, begin the application process, or
                support the ministry, we would love to hear from you.
              </p>
              <div className="d-flex justify-content-center gap-3 flex-wrap">
                <Button
                  href={applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  variant="success"
                  size="lg"
                >
                  Apply Now
                </Button>
                <Button
                  href="mailto:board@faithhomerestoration.org?subject=Faith%20Home%20Inquiry"
                  variant="outline-light"
                  size="lg"
                >
                  Contact Us
                </Button>
                <Button as={Link} to="/donate" variant="warning" size="lg">
                  Donate
                </Button>
              </div>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  );
}
