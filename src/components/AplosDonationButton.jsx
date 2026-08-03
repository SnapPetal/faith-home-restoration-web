/* eslint-disable react/prop-types */
import React from "react";
import clsx from "clsx";

const DONATION_URL = "https://donate.faithhomerestoration.org/";

export default function AplosDonationButton({
  children = "Donate",
  className,
  variant = "success",
  size,
}) {
  return (
    <a
      href={DONATION_URL}
      target="_blank"
      rel="noreferrer"
      className={clsx(
        "aplos-donation-button",
        "btn",
        `btn-${variant}`,
        size ? `btn-${size}` : null,
        className,
      )}
    >
      {children}
    </a>
  );
}
