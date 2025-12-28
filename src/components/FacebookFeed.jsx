import React, { useEffect } from "react";
import PropTypes from "prop-types";

/**
 * FacebookFeed Component
 * Embeds the Faith Home Restoration Facebook page feed with like/follow button
 */
function FacebookFeed({ width = 1000, height = 800 }) {
  useEffect(() => {
    // Load Facebook SDK
    if (window.FB) {
      window.FB.XFBML.parse();
    } else {
      // Initialize Facebook SDK if not already loaded
      window.fbAsyncInit = function () {
        window.FB.init({
          xfbml: true,
          version: "v18.0",
        });
      };

      // Load the SDK asynchronously
      (function (d, s, id) {
        var js,
          fjs = d.getElementsByTagName(s)[0];
        if (d.getElementById(id)) return;
        js = d.createElement(s);
        js.id = id;
        js.src = "https://connect.facebook.net/en_US/sdk.js";
        fjs.parentNode.insertBefore(js, fjs);
      })(document, "script", "facebook-jssdk");
    }
  }, []);

  return (
    <div className="facebook-feed-container d-flex justify-content-center">
      <div
        className="fb-page"
        data-href="https://www.facebook.com/faithhomerestoration/"
        data-tabs="timeline"
        data-width={width}
        data-height={height}
        data-small-header="false"
        data-adapt-container-width="false"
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
  );
}

FacebookFeed.propTypes = {
  width: PropTypes.number,
  height: PropTypes.number,
};

export default FacebookFeed;
