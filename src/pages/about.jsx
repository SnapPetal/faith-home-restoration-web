import { IKContext, IKImage } from 'imagekitio-react';
import React from 'react';

function About() {
  return (
    <div className="text-left bg-gray-50 text-gray-800 py-20 px-6">
      <h1 className="text-5xl font-bold mt-0 mb-6">Mission and Vision Statement</h1>
      <h3 className="text-5xl font-bold mt-0 mb-6">Mission</h3>
      <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
        The mission of Faith Home Restoration is to see women walk through the
        restoration process with God and share our experience, strength, and hope
        to encourage every woman each step of the way. Giving them a safe place to
        call home.
      </p>
      <h3 className="text-5xl font-bold mt-0 mb-6">Vision</h3>
      <p className="text-xl font-light leading-relaxed mt-6 mb-4 text-gray-800">
        Faith Home restoration is committed to growing and accommodating more women
        in need; so that those in the home can be sent out as employable, participating
        members of society, walking in faith, and the fullness of God.
      </p>
      <div className="flex justify-center">
        <div className="rounded-lg shadow-lg bg-white max-w-sm">
          <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
            <IKImage
              path="/IMG_3109.jpg"
              transformation={[{
                width: '400',
              }]}
            />
          </IKContext>
          <div className="p-6">
            <h5 className="text-gray-900 text-xl font-medium mb-2">Card title</h5>
            <p className="text-gray-700 text-base mb-4">
              Faith Home was established in August, 2013.  I have over 20 years
              experience serving others in this capacity.  Serving women and
              helping them gain a better understanding of their responsibilities
              in society and giving them the ability live on their own successfully.

              Faith Home is a non-profit corporation.  We have decided to utilize
              this business structure in order to be able to accept donations
              (clothes/food/furniture/money) and provide tax receipts to people
              interested in helping our mission.

              Faith Home is managed by Amy Crawford, as a volunteer.  She is
              the administrator who oversees all daily activity & bills.   We also
              have several other volunteers to provide prayer, mentoring, transportation,
              computer and resume assistance, lawn maintenance, and the women’s personal needs.

              Our objective is to give a goal plan to each women when they come & the
              ability to achieve it.

              Our home is our first leased property, leased from Moxie Management, Inc. We
              rely on the rental income from the residents we serve. We also receive
              monetary support from Hill Country Bible Church, as well as charitable
              donations from private parties.
            </p>
            <button type="button" className=" inline-block px-6 py-2.5 bg-blue-600 text-white font-medium text-xs leading-tight uppercase rounded shadow-md hover:bg-blue-700 hover:shadow-lg focus:bg-blue-700 focus:shadow-lg focus:outline-none focus:ring-0 active:bg-blue-800 active:shadow-lg transition duration-150 ease-in-out">Button</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default About;
