import { Outlet, Link } from "react-router-dom";
import React, { useState } from "react";
import { Navbar, Nav, Container } from "react-bootstrap";
import MarketingSignup from "./components/MarketingSignup";

export default function Layout() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar
        bg="dark"
        variant="dark"
        expand="lg"
        sticky="top"
        expanded={expanded}
        className="py-3 shadow-sm border-bottom border-secondary-subtle"
      >
        <Container>
          <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
            <div className="d-flex align-items-center justify-content-center rounded-circle bg-success bg-opacity-10 border border-success border-opacity-25" style={{ width: 42, height: 42 }}>
              <img
                src="/images/logo.png"
                height="26"
                className="img-fluid"
                alt="Faith Home Restoration Logo"
              />
            </div>
            <div className="d-flex flex-column">
              <span className="small text-uppercase text-warning fw-semibold tracking-wide" style={{ letterSpacing: "0.12rem" }}>Faith Home</span>
              <span className="fs-5 fw-semibold lh-1">Restoration</span>
            </div>
          </Navbar.Brand>
          <Navbar.Toggle
            aria-controls="basic-navbar-nav"
            onClick={() => setExpanded(!expanded)}
          />
          <Navbar.Collapse id="basic-navbar-nav">
            <Nav className="ms-auto align-items-lg-center">
              <Nav.Link
                as={Link}
                to="/"
                className="nav-link-custom mx-1 position-relative"
                onClick={() => setExpanded(false)}
              >
                Home
              </Nav.Link>
              <Nav.Link
                href="https://docs.google.com/document/d/1uw-jh1Z7SSRskY8ICMrtQlWHQonsvww6og8G48Wsbfg/edit?usp=sharing"
                target="_blank"
                rel="noreferrer"
                className="nav-link-custom mx-1 position-relative"
              >
                Application
              </Nav.Link>
              <Nav.Link
                as={Link}
                to="/testimonials"
                className="nav-link-custom mx-1 position-relative"
                onClick={() => setExpanded(false)}
              >
                Testimonials
              </Nav.Link>
              <Nav.Link
                as={Link}
                to="/donate"
                className="nav-link-custom mx-1 position-relative"
                onClick={() => setExpanded(false)}
              >
                Donate
              </Nav.Link>
              <Nav.Link
                as={Link}
                to="/about"
                className="nav-link-custom mx-1 position-relative"
                onClick={() => setExpanded(false)}
              >
                About
              </Nav.Link>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <main className="flex-grow-1 bg-light">
        <Outlet />
        <MarketingSignup />
      </main>

      <footer className="bg-dark text-white py-4">
        <Container>
          <div className="row align-items-center">
            <div className="col-md-6 text-center text-md-start mb-3 mb-md-0">
              <span className="small text-white-50">
                © {new Date().getFullYear()} Faith Home Restoration Inc. All
                Rights Reserved.
              </span>
            </div>
            <div className="col-md-6">
              <ul className="list-inline text-center text-md-end mb-0">
                <li className="list-inline-item">
                  <a
                    href="https://www.facebook.com/faithhomerestoration/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-light me-3 text-decoration-none social-link"
                    aria-label="Visit Faith Home Restoration on Facebook"
                  >
                    <i className="bi bi-facebook me-1"></i> Facebook
                  </a>
                </li>
                <li className="list-inline-item">
                  <a
                    href="https://www.instagram.com/faithhomerestoration/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-light me-3 text-decoration-none social-link"
                    aria-label="Visit Faith Home Restoration on Instagram"
                  >
                    <i className="bi bi-instagram me-1"></i> Instagram
                  </a>
                </li>
                <li className="list-inline-item">
                  <a
                    href="mailto:board@faithhomerestoration.org"
                    className="text-light text-decoration-none social-link"
                    aria-label="Email Faith Home Restoration"
                  >
                    <i className="bi bi-envelope me-1"></i> Contact
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </Container>
      </footer>

      <style>
        {`
        .nav-link-custom {
          color: rgba(255, 255, 255, 0.86);
          transition: all 0.25s ease;
          padding: 0.6rem 0.9rem;
          border-radius: 999px;
          position: relative;
          font-weight: 600;
        }

        .nav-link-custom:hover,
        .nav-link-custom:focus,
        .nav-link-custom.active {
          color: white !important;
          background-color: rgba(255, 255, 255, 0.08);
        }

        .nav-link-custom::after {
          content: '';
          position: absolute;
          bottom: 0.2rem;
          left: 50%;
          width: 0;
          height: 2px;
          background-color: rgba(255, 255, 255, 0.9);
          transition: all 0.25s ease;
          border-radius: 999px;
        }

        .nav-link-custom:hover::after,
        .nav-link-custom:focus::after,
        .nav-link-custom.active::after {
          width: 60%;
          left: 20%;
        }

        .social-link {
          transition: all 0.25s ease;
          padding: 0.25rem;
        }

        .social-link:hover {
          color: white !important;
          transform: translateY(-2px);
        }
        `}
      </style>
    </div>
  );
}
