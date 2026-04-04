/* eslint-disable react/prop-types */
import React, { useEffect } from "react";
import clsx from "clsx";

const APLOS_WIDGET_ID = "74FBC935DD32BF269ED1EBB768FE5969";
const APLOS_WIDGET_SCRIPT_ID = "aplos-donations-widget-script";
const APLOS_WIDGET_SRC =
  "https://cdn.aplos.com/widgets/donations/1.0.2/donations.min.js";

function ensureAplosWidgetScript() {
  if (document.getElementById(APLOS_WIDGET_SCRIPT_ID)) {
    return;
  }

  const script = document.createElement("script");
  script.id = APLOS_WIDGET_SCRIPT_ID;
  script.src = APLOS_WIDGET_SRC;
  script.async = true;
  document.body.appendChild(script);
}

export default function AplosDonationButton({
  children = "Donate",
  className,
  variant = "success",
  size,
}) {
  useEffect(() => {
    ensureAplosWidgetScript();
  }, []);

  return (
    <button
      type="button"
      data-widget-id={APLOS_WIDGET_ID}
      className={clsx(
        "aplos-donation-button",
        "btn",
        `btn-${variant}`,
        size ? `btn-${size}` : null,
        className,
      )}
    >
      {children}
    </button>
  );
}
