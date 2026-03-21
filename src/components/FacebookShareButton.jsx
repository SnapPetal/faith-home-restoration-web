import React from "react";
import PropTypes from "prop-types";
import { Button } from "react-bootstrap";

const FB_BRAND_COLOR = "#1877F2";

/**
 * FacebookShareButton Component
 * Allows sharing content on Facebook with proper brand styling.
 */
function FacebookShareButton({
  url = window.location.href,
  quote = "",
  hashtag = "#FaithHomeRestoration",
  size = "sm",
  variant = "facebook",
  className = "",
  label = "Share on Facebook",
}) {
  const handleShare = () => {
    const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(quote)}&hashtag=${encodeURIComponent(hashtag)}`;
    window.open(shareUrl, "facebook-share-dialog", "width=800,height=600");
  };

  const isBrand = variant === "facebook";

  return (
    <Button
      variant={isBrand ? undefined : variant}
      size={size}
      onClick={handleShare}
      aria-label={`Share on Facebook: ${quote ? quote.substring(0, 60) : url}`}
      className={`d-flex align-items-center justify-content-center gap-2 ${className}`}
      style={
        isBrand
          ? {
              backgroundColor: FB_BRAND_COLOR,
              borderColor: FB_BRAND_COLOR,
              color: "#fff",
            }
          : undefined
      }
    >
      <i className="bi bi-facebook"></i>
      <span>{label}</span>
    </Button>
  );
}

FacebookShareButton.propTypes = {
  url: PropTypes.string,
  quote: PropTypes.string,
  hashtag: PropTypes.string,
  size: PropTypes.string,
  variant: PropTypes.string,
  className: PropTypes.string,
  label: PropTypes.string,
};

export default FacebookShareButton;
