import React from "react";
import PropTypes from "prop-types";
import { Button } from "react-bootstrap";

/**
 * FacebookShareButton Component
 * Allows sharing content on Facebook
 */
function FacebookShareButton({
  url = window.location.href,
  quote = "",
  hashtag = "#FaithHomeRestoration",
  size = "sm",
  variant = "outline-primary",
  className = "",
}) {
  const handleShare = () => {
    const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(quote)}&hashtag=${encodeURIComponent(hashtag)}`;
    window.open(shareUrl, "facebook-share-dialog", "width=800,height=600");
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleShare}
      className={`d-flex align-items-center gap-2 ${className}`}
    >
      <i className="bi bi-facebook"></i>
      <span>Share on Facebook</span>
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
};

export default FacebookShareButton;
