import React from "react";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col justify-center p-2 bg-gray-50 text-gray-800">
      <div className="max-w-screen-lg mx-auto flex-grow">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="text-center">
            <img
              className="w-40 mx-auto mb-4"
              alt="Faith Home Restoration Logo"
              src="/images/logo_full.png"
            />
            <p className="text-lg font-light leading-relaxed mb-4">
              The mission of Faith Home Restoration is to see women walk through
              the restoration process with God and share our experience,
              strength, and hope to encourage every woman each step of the way.
              Giving them a safe place to call home.
            </p>
          </div>
          <div>
            <iframe
              width="100%"
              height="315"
              src="https://www.youtube-nocookie.com/embed/nt_dbQ-SF-U"
              title="YouTube video player"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          </div>
        </div>
        <div className="text-center mt-8">
          <h6 className="font-medium leading-tight text-2xl mb-2 text-gray-600">
            Faith Home
          </h6>
          <p className="text-lg font-light leading-relaxed">
            Faith Home is located near the NW Austin/Cedar Park area. With a
            growing population of women needing a fresh start, our mission is to
            provide a safe and loving environment for women to grow in their
            relationship with God and others.
          </p>
        </div>
      </div>
      <style>
        {`
          @media (max-width: 640px) {
            .grid-cols-1 {
              grid-template-columns: 1fr;
            }
          }
        `}
      </style>
    </div>
  );
}
