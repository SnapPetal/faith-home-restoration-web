/* eslint-disable react/prop-types */
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

const APLOS_WIDGET_ID = "74FBC935DD32BF269ED1EBB768FE5969";
const APLOS_HOSTED_DONATION_URL =
  "https://www.aplos.com/aws/give/FaithHomeRestoration";
const APLOS_WIDGET_SRC =
  "https://cdn.aplos.com/widgets/donations/1.0.2/donations.min.js";
const APLOS_WIDGET_SCRIPT_ID = "aplos-donations-widget-script";
const APLOS_FRAME_ID = "aplos-donation-frame";
const APLOS_FRAME_SRC_BASE =
  "https://www.aplos.com/aws/pub/client-apps/donations";
const APLOS_MESSAGE_TYPES = new Set(["CLOSED", "SUCCESS"]);
const APLOS_FALLBACK_TIMEOUT_MS = 2500;

function ensureIframe() {
  let iframe = document.getElementById(APLOS_FRAME_ID);

  if (iframe) {
    return iframe;
  }

  iframe = document.createElement("iframe");
  iframe.id = APLOS_FRAME_ID;
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.zIndex = "2147483647";
  iframe.style.display = "none";
  iframe.style.border = "0";
  iframe.style.overflowX = "hidden";
  iframe.style.overflowY = "auto";
  iframe.style.visibility = "visible";
  iframe.style.margin = "0";
  iframe.style.padding = "0";
  iframe.style.position = "fixed";
  iframe.style.left = "0";
  iframe.style.top = "0";
  iframe.frameBorder = "0";
  iframe.setAttribute("allowtransparency", "true");
  document.body.appendChild(iframe);

  return iframe;
}

function resetIframe() {
  const iframe = ensureIframe();
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.display = "none";
  iframe.removeAttribute("src");
}

function openWidget(widgetId) {
  const iframe = ensureIframe();
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.display = "block";
  iframe.setAttribute("src", `${APLOS_FRAME_SRC_BASE}/${widgetId}`);
}

function openHostedDonationPage() {
  window.open(APLOS_HOSTED_DONATION_URL, "_blank", "noopener,noreferrer");
}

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
  const buttonRef = useRef(null);
  const fallbackTimeoutRef = useRef(null);

  useEffect(() => {
    ensureAplosWidgetScript();
    const iframe = ensureIframe();

    const handleMessage = (event) => {
      if (!APLOS_MESSAGE_TYPES.has(event.data)) {
        return;
      }

      window.clearTimeout(fallbackTimeoutRef.current);
      resetIframe();
    };

    const handleClick = () => {
      window.clearTimeout(fallbackTimeoutRef.current);
      iframe.addEventListener(
        "load",
        () => {
          window.clearTimeout(fallbackTimeoutRef.current);
        },
        { once: true },
      );
      openWidget(APLOS_WIDGET_ID);
      fallbackTimeoutRef.current = window.setTimeout(() => {
        resetIframe();
        openHostedDonationPage();
      }, APLOS_FALLBACK_TIMEOUT_MS);
    };

    const button = buttonRef.current;
    button?.addEventListener("click", handleClick);
    window.addEventListener("message", handleMessage);

    return () => {
      window.clearTimeout(fallbackTimeoutRef.current);
      button?.removeEventListener("click", handleClick);
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  return (
    <button
      ref={buttonRef}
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
