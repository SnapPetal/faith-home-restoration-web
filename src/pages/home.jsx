import React from 'react';

function Home() {
  return (
    <div className="box-content m-5">
      <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
        The mission of Faith Home Restoration is to see women walk through the restoration
        process with God and share our experience, strength, and hope to encourage every
        woman each step of the way. Giving them a safe place to call home.
      </p>
      <div className="aspect-w-16 aspect-h-9">
        <iframe title="Faith Home" src="https://youtu.be/nt_dbQ-SF-U" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      </div>
    </div>
  );
}

export default Home;
