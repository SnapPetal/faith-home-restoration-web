import React, { useEffect, useState, useRef, useCallback } from "react";
import PropTypes from "prop-types";

/**
 * FacebookFeed Component
 * Embeds the Faith Home Restoration Facebook page feed with like/follow button.
 * Responsive — adapts to container width automatically.
 */
function FacebookFeed({ maxWidth = 500, height = 700 }) {
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const containerRef = useRef(null);
  const timeoutRef = useRef(null);

  const parseFB = useCallback(() => {
    if (window.FB && containerRef.current) {
      window.FB.XFBML.parse(containerRef.current, () => {
        setStatus("ready");
        clearTimeout(timeoutRef.current);
      });
    }
  }, []);

  useEffect(() => {
    // Timeout — if the embed hasn't rendered after 10s, show fallback
    timeoutRef.current = setTimeout(() => {
      if (status === "loading") {
        setStatus("error");
      }
    }, 10000);

    if (window.FB) {
      parseFB();
    } else {
      window.fbAsyncInit = function () {
        window.FB.init({
          xfbml: true,
          version: "v21.0",
        });
        parseFB();
      };

      const script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.defer = true;
      script.onerror = () => setStatus("error");

      if (!document.getElementById("facebook-jssdk")) {
        document.body.appendChild(script);
      }
    }

    return () => clearTimeout(timeoutRef.current);
  }, [parseFB, status]);

  return (
    <div ref={containerRef} className="facebook-feed-container">
      {/* Loading indicator */}
      {status === "loading" && (
        <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
          <div className="spinner-border text-primary mb-3" role="status">
            <span className="visually-hidden">Loading Facebook feed...</span>
          </div>
          <p className="mb-0">Loading Facebook feed...</p>
        </div>
      )}

      {/* Facebook embed */}
      <div
        className="d-flex justify-content-center"
        style={{ opacity: status === "ready" ? 1 : 0, transition: "opacity 0.4s ease" }}
      >
        <div
          className="fb-page"
          data-href="https://www.facebook.com/faithhomerestoration/"
          data-tabs="timeline,events"
          data-width={maxWidth}
          data-height={height}
          data-small-header="false"
          data-adapt-container-width="true"
          data-hide-cover="false"
          data-show-facepile="true"
        >
          <blockquote
            cite="https://www.facebook.com/faithhomerestoration/"
            className="fb-xfbml-parse-ignore"
          >
            <a href="https://www.facebook.com/faithhomerestoration/">
              Faith Home Restoration
            </a>
          </blockquote>
        </div>
      </div>

      {/* Error fallback */}
      {status === "error" && (
        <div className="text-center py-5">
          <i className="bi bi-facebook fs-1 text-primary mb-3 d-block"></i>
          <h5 className="fw-bold mb-3">Visit Us on Facebook</h5>
          <p className="text-muted mb-4">
            Follow Faith Home Restoration for daily inspiration, updates, and
            prayer requests.
          </p>
          <a
            href="https://www.facebook.com/faithhomerestoration/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary d-inline-flex align-items-center gap-2"
          >
            <i className="bi bi-facebook"></i>
            <span>View Our Facebook Page</span>
          </a>
        </div>
      )}
    </div>
  );
}

FacebookFeed.propTypes = {
  maxWidth: PropTypes.number,
  height: PropTypes.number,
};

export default FacebookFeed;
