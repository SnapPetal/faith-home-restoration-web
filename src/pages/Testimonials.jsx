import React, { useState, useMemo } from "react";
import LazyLoad from "react-lazyload";
import { Container, Row, Col, Card } from "react-bootstrap";
import FacebookShareButton from "../components/FacebookShareButton";

// Categories for filtering testimonials
const CATEGORIES = {
  all: "All Testimonies",
  "addiction-recovery": "Addiction Recovery",
  "family-restoration": "Family Restoration",
  "faith-journey": "Faith Journey",
  rehabilitation: "Rehabilitation",
  "personal-growth": "Personal Growth",
};

// Testimonial data with categories
const TESTIMONIALS = [
  {
    id: 1,
    name: "Stacie",
    role: "Resident",
    image: "/images/stacie.png",
    categories: ["faith-journey", "personal-growth"],
    content: [
      "I have been at Faith Home for a year and a half, and my life has changed so much for the better. I've developed a close relationship with the Lord, more profound than I ever imagined. Being at Faith Home has allowed me to truly understand what it means to have people in my life who love me. The other women here are like my sisters, and Amy is amazing—she radiates the Lord in everything she does.",
      "Faith Home provides numerous resources, including clothes, food, financial aid, and much more. I love living here, and I'm incredibly grateful for this chapter in my life. I'm happier than I've ever been because I have a newfound peace since learning how much the Lord loves me. I never felt worthy before, but I do now. This feels like my home for now, and I love helping out in any way I can.",
      "I highly recommend Faith Home to anyone interested in coming here. I am very, very grateful to Amy and the board for all their help. The support here is beyond what I ever thought was available. I can't say enough about this home.",
    ],
  },
  {
    id: 2,
    name: "Rachel",
    role: "Resident",
    image: "/images/rachel.png",
    categories: ["faith-journey", "rehabilitation"],
    content: [
      "I was in a terrible place when I came to Faith Home. It was a Godsend and truly saved my life. Faith Home has allowed me to draw closer to God and become the person He intended me to be. I'm incredibly thankful that Faith Home was here to help me get my life together. I don't know what I would have done without these women.",
      "Amy is an amazing mentor, and she has taught me so many things, including how to pray. I believe that God led me here, shaping me into the woman He meant me to be. Faith Home has been instrumental in my journey of transformation, and I am profoundly grateful.",
    ],
  },
  {
    id: 3,
    name: "Toni",
    role: "Resident",
    image: "/images/toni.png",
    categories: ["faith-journey", "personal-growth"],
    content: [
      "Over the last 24 years, I have been on a journey filled with both ups and downs. It was during the lows in my life that I reached out to God. My relationship with God was scattered at best, and deep down, I had a thirst to learn more about Christianity. However, every time I tried to grow in my relationship with Christ, the devil wreaked havoc in my life, which in turn scared me away from learning more about my God.",
      "I was not equipped with the knowledge or spiritual warfare abilities needed to move forward in Christ. Only through the power of Jesus and my growing faith in this past year have I been able to build my relationship with the most important and miraculous being—my God, Jesus Christ, the Faithful Son, and the Holy Spirit.",
    ],
  },
  {
    id: 4,
    name: "Kristi",
    role: "Resident",
    image: "/images/kristi.png",
    categories: ["faith-journey", "family-restoration"],
    content: [
      "The Lord has profoundly transformed my life. Through Him, I now have a home to find stillness, and God has blessed me with a good job. I've rebuilt relationships with family and friends. I am deeply grateful to God and Faith Home for providing me with this time and place to grow and become a woman of integrity. Most importantly, I am thankful for my relationship with Jesus Christ, my Savior. The opportunity and blessing that this home is are truly unique!",
      "Unfortunately, in my fleshly state, I had placed God on the back burner. Today, He is front and center in my life. He was always there – He never left. It was me who left and was running away from my Lord and Savior. What a blessing it is that He never gave up on me, even after I had given up on myself. Faith Home has become a place to rest, repent, and reconnect with Jesus. With love in my heart.",
    ],
  },
  {
    id: 5,
    name: "Sarah H.",
    role: "Resident",
    image: null, // No image available
    categories: ["addiction-recovery", "family-restoration", "faith-journey"],
    content: [
      "God has transformed my life in ways I never thought possible. For over a decade, I was trapped in a cycle of addiction, incarceration, and broken relationships. The weight of my past—losing my parents and being separated from my daughter—drove me deeper into despair. I was lost, angry, and completely disconnected from who I was meant to be.",
      "My turning point came during my last incarceration in 2021. What seemed like an 8-year sentence became my greatest blessing—a divine intervention that saved my life. Like Joseph in the Bible, what was meant for harm, God used for good (Genesis 50:20). In that season of isolation, I discovered true freedom through Christ.",
      "Through God&apos;s grace, I found the courage to take responsibility for my actions, forgive those who hurt me, and most importantly, forgive myself. I learned that vulnerability isn&apos;t weakness—it&apos;s the foundation of true strength. My time in prison became a wilderness experience where I drew closer to God than ever before, guided by Psalm 27:8: &quot;When You said, &apos;Seek My face,&apos; my heart said to You, &apos;Your face, Lord, I will seek.&apos;&quot;",
      "Today, I&apos;m living proof of God&apos;s redeeming love. I have a job I love, recently got my driver&apos;s license after 10 years, and just bought my first car. But the greatest miracles are the restored relationships with my daughter and family—blessings I once thought were lost forever.",
      "&quot;For I know the plans I have for you,&quot; declares the Lord, &quot;plans to prosper you and not to harm you, plans to give you hope and a future.&quot; — Jeremiah 29:11",
      "Faith Home Restoration has been an answered prayer in my journey. The peace and purpose I&apos;ve found in Christ surpass anything I could have imagined. To anyone struggling—don&apos;t give up. God can take your broken pieces and create something beautiful. I&apos;m living proof of His redeeming love.",
    ],
  },
];

export default function Testimonials() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Filter testimonials based on active category and search query
  const filteredTestimonials = useMemo(() => {
    return TESTIMONIALS.filter((testimonial) => {
      const matchesCategory =
        activeCategory === "all" ||
        testimonial.categories.includes(activeCategory);
      const matchesSearch = testimonial.content.some((paragraph) =>
        paragraph.toLowerCase().includes(searchQuery.toLowerCase()),
      );
      return matchesCategory && (searchQuery === "" || matchesSearch);
    });
  }, [activeCategory, searchQuery]);
  return (
    <section className="bg-light py-5">
      <Container className="text-center">
        <Row className="justify-content-center mb-5">
          <Col lg={10}>
            <h2 className="display-4 fw-bold mb-4">
              Stories of Transformation
            </h2>
            <h3 className="fw-semibold text-secondary mb-4">Psalm 66:16</h3>
            <p className="lead fst-italic mb-4">
              &ldquo;Come and hear, all you who fear God, and I will tell what
              he has done for my soul.&rdquo;
            </p>

            {/* Search and Filter Section */}
            <div className="mb-5">
              <div className="mb-4">
                <input
                  type="text"
                  className="form-control form-control-lg mx-auto"
                  placeholder="Search testimonies..."
                  style={{ maxWidth: "500px" }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
                {Object.entries(CATEGORIES).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setActiveCategory(key)}
                    className={`btn btn-sm px-3 py-2 ${
                      activeCategory === key
                        ? "btn-primary"
                        : "btn-outline-primary"
                    }`}
                  >
                    {label}
                    {activeCategory === key && (
                      <span className="ms-2">
                        <i className="bi bi-check-lg"></i>
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {searchQuery && (
                <div className="text-muted mb-3">
                  Showing {filteredTestimonials.length} testimonies matching
                  &quot;{searchQuery}&quot;
                  <button
                    className="btn btn-link text-decoration-none"
                    onClick={() => setSearchQuery("")}
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>

            {/* Testimonials Grid */}
            {filteredTestimonials.length > 0 ? (
              <Row className="g-4 mb-5">
                {filteredTestimonials.map((testimonial) => (
                  <Col key={testimonial.id} lg={6} className="mb-4">
                    <Card className="h-100 shadow border-0 p-4 testimonial-card">
                      <Card.Body className="d-flex flex-column">
                        <blockquote className="mb-4">
                          {testimonial.content.map((paragraph, index) => (
                            <p
                              key={index}
                              className="text-start mb-3"
                              dangerouslySetInnerHTML={{ __html: paragraph }}
                            />
                          ))}
                        </blockquote>
                        <div className="mt-auto">
                          <div className="d-flex align-items-center mb-3">
                            {testimonial.image ? (
                              <LazyLoad height={80}>
                                <img
                                  src={testimonial.image}
                                  alt={`Testimonial from ${testimonial.name}`}
                                  className="rounded-circle me-3"
                                  style={{
                                    width: "64px",
                                    height: "64px",
                                    objectFit: "cover",
                                  }}
                                />
                              </LazyLoad>
                            ) : (
                              <div
                                className="d-flex align-items-center justify-content-center rounded-circle me-3 bg-primary text-white"
                                style={{
                                  width: "64px",
                                  height: "64px",
                                  fontSize: "1.5rem",
                                  fontWeight: "bold",
                                }}
                              >
                                {testimonial.name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")}
                              </div>
                            )}
                            <div className="text-start">
                              <div className="fw-bold">{testimonial.name}</div>
                              <div className="text-secondary small">
                                {testimonial.role}
                              </div>
                              <div className="mt-2">
                                {testimonial.categories.map((cat) => (
                                  <span
                                    key={cat}
                                    className="badge bg-light text-primary me-1 mb-1"
                                  >
                                    {CATEGORIES[cat]}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                          <FacebookShareButton
                            url="https://www.faithhomerestoration.org/testimonials"
                            quote={`"${testimonial.content[0].substring(0, 200)}..." - ${testimonial.name}, Faith Home Restoration`}
                            hashtag="#FaithHomeRestoration"
                            size="sm"
                            variant="outline-primary"
                            className="w-100"
                          />
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                ))}
              </Row>
            ) : (
              <div className="text-center py-5">
                <h4 className="text-muted">
                  No testimonies match your search criteria.
                </h4>
                <button
                  className="btn btn-link"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategory("all");
                  }}
                >
                  Clear all filters
                </button>
              </div>
            )}

            {/* Add some custom styles */}
            <div
              dangerouslySetInnerHTML={{
                __html: `
                <style>
                  .testimonial-card {
                    transition: transform 0.3s ease, box-shadow 0.3s ease;
                  }
                  .testimonial-card:hover {
                    transform: translateY(-5px);
                    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1) !important;
                  }
                  .badge {
                    font-size: 0.7rem;
                    font-weight: 500;
                  }
                </style>
              `,
              }}
            />
          </Col>
        </Row>
      </Container>
    </section>
  );
}
