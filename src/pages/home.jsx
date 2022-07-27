import React from 'react';
import logo from '../logo_full.png';

function Home() {
  return (
    <div className="lg:mx-80 mx-5">
      <img className="float-right w-40 mb-4" alt="Faith Home Restoration Logo" src={logo} />
      <p className="align-middle text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
        The mission of Faith Home Restoration is to see women walk through the restoration
        process with God and share our experience, strength, and hope to encourage every
        woman each step of the way. Giving them a safe place to call home.
      </p>
      <iframe className="w-full aspect-video md:aspect-square" title="Faith Home" src="https://youtu.be/nt_dbQ-SF-U" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      <h6 className="font-medium leading-tight text-2xl mt-0 mb-2 text-gray-600">Faith Home</h6>
      <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
        Faith Home is located near the NW Austin/Cedar Park area.  With a growing population
        of women needing a fresh start, our mission is to raise a body of believers that is
        obedient to Jesus Christ – saved and delivered so they can walk in the fullness of
        the destiny God has for them.
      </p>
    </div>
  );
}

export default Home;
