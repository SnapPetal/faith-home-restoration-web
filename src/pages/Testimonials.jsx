import React, { useDeferredValue, useMemo, useState } from "react";
import { Container, Row, Col, Card } from "react-bootstrap";
import FacebookShareButton from "../components/FacebookShareButton";
import "./Testimonials.css";

const CATEGORIES = {
  all: "All Testimonies",
  "addiction-recovery": "Addiction Recovery",
  "family-restoration": "Family Restoration",
  "faith-journey": "Faith Journey",
  rehabilitation: "Rehabilitation",
  "personal-growth": "Personal Growth",
};

const TESTIMONIALS = [
  {
    id: 1,
    name: "Stacie",
    role: "Resident",
    image: "/images/stacie.png",
    categories: ["faith-journey", "personal-growth"],
    content: [
      "I have been at Faith Home for a year and a half, and my life has changed so much for the better. I have developed a close relationship with the Lord, deeper than I ever imagined. Being at Faith Home has helped me truly understand what it means to have people in my life who love me. The other women here are like my sisters, and Amy is amazing; she reflects the Lord in everything she does.",
      "Faith Home provides so many resources, including clothes, food, financial assistance, and much more. I love living here, and I am incredibly grateful for this chapter in my life. I am happier than I have ever been because I have found a new peace through learning how much the Lord loves me. I never felt worthy before, but now I do. This feels like home for me right now, and I love helping in any way I can.",
      "I highly recommend Faith Home to anyone considering coming here. I am deeply grateful to Amy and the board for all their help. The support here is beyond anything I ever thought was available. I cannot say enough about this home.",
    ],
  },
  {
    id: 2,
    name: "Rachel",
    role: "Resident",
    image: "/images/rachel.png",
    categories: ["faith-journey", "rehabilitation"],
    content: [
      "I was in a terrible place when I came to Faith Home. It was a Godsend and truly saved my life. Faith Home has helped me draw closer to God and become the person He intended me to be. I am incredibly thankful that Faith Home was here to help me rebuild my life. I do not know what I would have done without these women.",
      "Amy is an amazing mentor, and she has taught me so many things, including how to pray. I believe God led me here and is shaping me into the woman He created me to be. Faith Home has been instrumental in my journey of transformation, and I am profoundly grateful.",
    ],
  },
  {
    id: 3,
    name: "Toni",
    role: "Resident",
    image: "/images/toni.png",
    categories: ["faith-journey", "personal-growth"],
    content: [
      "Over the last 24 years, I have been on a journey filled with both highs and lows. It was during the lowest points in my life that I reached out to God. My relationship with Him was scattered at best, and deep down, I had a strong desire to learn more about Christianity. However, every time I tried to grow in my relationship with Christ, the enemy brought chaos into my life, which scared me away from learning more about God.",
      "I was not equipped with the knowledge or spiritual strength I needed to move forward in Christ. Only through the power of Jesus and my growing faith over the past year have I been able to build a relationship with the most important and miraculous One: God, Jesus Christ, the Faithful Son, and the Holy Spirit.",
    ],
  },
  {
    id: 4,
    name: "Kristi",
    role: "Resident",
    image: "/images/kristi.png",
    categories: ["faith-journey", "family-restoration"],
    content: [
      "The Lord has profoundly transformed my life. Through Him, I now have a home where I can find stillness, and God has blessed me with a good job. I have rebuilt relationships with family and friends. I am deeply grateful to God and to Faith Home for providing me with the time and place to grow and become a woman of integrity. Most importantly, I am thankful for my relationship with Jesus Christ, my Savior. The opportunity and blessing of this home are truly unique.",
      "In my fleshly state, I had placed God on the back burner. Today, He is front and center in my life. He was always there. He never left. I was the one who left and ran from my Lord and Savior. What a blessing it is that He never gave up on me, even after I had given up on myself. Faith Home has become a place to rest, repent, and reconnect with Jesus.",
    ],
  },
  {
    id: 5,
    name: "Sarah H.",
    role: "Resident",
    image: null,
    categories: ["addiction-recovery", "family-restoration", "faith-journey"],
    content: [
      "God has transformed my life in ways I never thought possible. For more than a decade, I was trapped in a cycle of addiction, incarceration, and broken relationships. The weight of my past, including the loss of my parents and separation from my daughter, drove me deeper into despair. I was lost, angry, and completely disconnected from who I was created to be.",
      "My turning point came during my last incarceration in 2021. What seemed like an eight-year sentence became my greatest blessing, a divine intervention that saved my life. Like Joseph in the Bible, what was meant for harm, God used for good (Genesis 50:20). In that season of isolation, I discovered true freedom through Christ.",
      "Through God&apos;s grace, I found the courage to take responsibility for my actions, forgive those who hurt me, and, most importantly, forgive myself. I learned that vulnerability is not weakness; it is the foundation of true strength. My time in prison became a wilderness season in which I drew closer to God than ever before, guided by Psalm 27:8: &quot;When You said, &apos;Seek My face,&apos; my heart said to You, &apos;Your face, Lord, I will seek.&apos;&quot;",
      "Today, I am living proof of God&apos;s redeeming love. I have a job I love, recently got my driver&apos;s license after ten years, and just bought my first car. But the greatest miracles are the restored relationships with my daughter and family, blessings I once thought were lost forever.",
      "&quot;For I know the plans I have for you,&quot; declares the Lord, &quot;plans to prosper you and not to harm you, plans to give you hope and a future.&quot; - Jeremiah 29:11",
      "Faith Home Restoration has been an answered prayer in my journey. The peace and purpose I have found in Christ surpass anything I could have imagined. To anyone who is struggling: do not give up. God can take your broken pieces and create something beautiful. I am living proof of His redeeming love.",
    ],
  },
];

const PREPARED_TESTIMONIALS = TESTIMONIALS.map((testimonial) => {
  const initials = testimonial.name
    .split(" ")
    .map((namePart) => namePart[0])
    .join("");

  return {
    ...testimonial,
    initials,
    searchableContent: testimonial.content.join(" ").toLowerCase(),
    shareQuote: `"${testimonial.content[0].substring(0, 200)}..." - ${testimonial.name}, Faith Home Restoration`,
  };
});

export default function Testimonials() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedSearchQuery = deferredSearchQuery.trim().toLowerCase();

  const filteredTestimonials = useMemo(() => {
    return PREPARED_TESTIMONIALS.filter((testimonial) => {
      const matchesCategory =
        activeCategory === "all" ||
        testimonial.categories.includes(activeCategory);
      const matchesSearch =
        normalizedSearchQuery === "" ||
        testimonial.searchableContent.includes(normalizedSearchQuery);

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, normalizedSearchQuery]);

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

            <div className="mb-5">
              <div className="mb-4">
                <input
                  type="text"
                  className="form-control form-control-lg mx-auto"
                  placeholder="Search testimonies..."
                  style={{ maxWidth: "500px" }}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>

              <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
                {Object.entries(CATEGORIES).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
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
                        <i className="bi bi-check-lg" aria-hidden="true"></i>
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
                    type="button"
                    className="btn btn-link text-decoration-none"
                    onClick={() => setSearchQuery("")}
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>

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
                              <img
                                src={testimonial.image}
                                alt={`Testimonial from ${testimonial.name}`}
                                className="rounded-circle me-3 testimonial-avatar"
                                width="64"
                                height="64"
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <div className="testimonial-avatar-placeholder d-flex align-items-center justify-content-center rounded-circle me-3 bg-primary text-white">
                                {testimonial.initials}
                              </div>
                            )}
                            <div className="text-start">
                              <div className="fw-bold">{testimonial.name}</div>
                              <div className="text-secondary small">
                                {testimonial.role}
                              </div>
                              <div className="mt-2">
                                {testimonial.categories.map((category) => (
                                  <span
                                    key={category}
                                    className="badge testimonial-category-badge bg-light text-primary me-1 mb-1"
                                  >
                                    {CATEGORIES[category]}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                          <FacebookShareButton
                            url="https://www.faithhomerestoration.org/testimonials"
                            quote={testimonial.shareQuote}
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
                  type="button"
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
          </Col>
        </Row>
      </Container>
    </section>
  );
}
