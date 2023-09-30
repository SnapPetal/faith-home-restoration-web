import React from "react";

function Donate() {
  return (
    <div className="text-center bg-gray-50 text-gray-800 xl:h-screen">
      <div className="text-left">
        <h1 className="text-5xl font-bold mt-0 mb-6">Sponsor a Resident</h1>
        <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
          If you are interested in sponsoring a Resident, please take a moment
          to review what it entails in the document below. Each resident costs
          approximately $750 per month to support. As the residents become more
          self sufficient they contribute to this figure. Dependent on the
          resident’s financial circumstances partial to temporary full
          scholarships may be available. Please take a moment to consider what
          the Lord leads you to contribute to help support these residents
          seeking their way back to a Christ centered life. Resident sponsorship
          for a new move-in
        </p>
        <h1 className="text-5xl font-bold mt-0 mb-6">Ongoing Needs</h1>
        <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
          Cleaning Supplies Trash bags, toilet paper, paper towels, etc. Food
          stuffs, meat, coffee, vegetables, canned goods, etc. Women’s clothing
          and shoes Women’s hygiene items HEB or Walmart gift cards for
          personnel needs
        </p>
      </div>
      <a
        className="inline-block px-7 py-3 bg-green-600 text-white font-medium text-sm leading-snug uppercase rounded shadow-md hover:bg-green-700 hover:shadow-lg focus:bg-green-700 focus:shadow-lg focus:outline-none focus:ring-0 active:bg-green-800 active:shadow-lg transition duration-150 ease-in-out"
        data-mdb-ripple="true"
        data-mdb-ripple-color="light"
        href="https://www.aplos.com/aws/give/FaithHomeRestoration"
        role="button"
      >
        Donate Now
      </a>
    </div>
  );
}

export default Donate;
