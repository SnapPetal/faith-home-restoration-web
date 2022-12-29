import React from 'react';
import { IKContext, IKImage } from 'imagekitio-react';

function Testimonials() {
  return (
    <section className="bg-white dark:bg-gray-900">
      <div className="py-8 px-4 mx-auto max-w-screen-xl text-center lg:py-16 lg:px-6">
        <div className="mx-auto max-w-screen-sm">
          <h2 className="mb-4 text-4xl tracking-tight font-extrabold text-gray-900 dark:text-white">Testimonials</h2>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Psalm 66:16</h3>
          <p className="mb-8 font-light text-gray-500 lg:mb-16 sm:text-xl dark:text-gray-400">Come and hear, all you who fear God, and I will tell what he has done for my soul.</p>
        </div>
        <div className="grid mb-8 lg:mb-12 lg:grid-cols-2">
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-500 dark:text-gray-400">
              <p className="my-4">
                I was in a terrible place when I came to Faith home. It
                was a God-send and saved my life. Faith home has allowed
                me to get closer to God and to become a better person. The
                person that God meant me to be. I&apos;m so thankful that Faith
                Home was here to help me get my life together. I don&apos;t know
                what I would have done without these women. Amy is an amazing
                mentor, and she has taught me so many things including how to
                pray. I know that God brought me here, and he is shaping me
                into the woman he meant me to be.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <IKImage
                  className="w-9 h-9 rounded-full"
                  path="/rachel.png"
                />
              </IKContext>
              <div className="space-y-0.5 font-medium dark:text-white text-left">
                <div>Rachel</div>
              </div>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 md:p-12 dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-500 dark:text-gray-400">
              <p className="my-4">
                Over the last 24 years I have been on a journey that was full of ups
                and downs.  It was during the lows in my life I reached out for
                God. The relationship I had with my God was scattered, at best.  Deep
                down I had thirst to find out more about Christianity.  Every time
                I would try to grow in my relationship with Christ – the devil
                would reek havoc in my life - which intern scared me away from
                learning about My God.   I was not equipped with the knowledge
                nor the spiritual warfare ability needed to move forward in
                Christ.  It has only been through the power of Jesus and my growing
                faith this past year that I have been able to build my relationship
                with the most important miraculous being - my God, Jesus Christ, the
                Faithful Son and the holy spirit.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <IKImage
                  className="w-9 h-9 rounded-full"
                  path="/toni.png"
                />
              </IKContext>
              <div className="space-y-0.5 font-medium dark:text-white text-left">
                <div>Toni</div>
              </div>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 lg:border-b-0 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-500 dark:text-gray-400">
              <p className="my-4">
                The Lord has greatly changed my life.  Because of Him I
                have a home to be still in and God gave me a good job.  I
                have relationships with family and friends again. I am
                grateful to God and Faith Home for allowing me to have
                this time and place to grow and become a woman of
                integrity.  Mostly – I am thankful for my relationship
                with Jesus Christ, My Savior.  What a unique opportunity
                & blessing this home is!  Unfortunately, while in my flesh,
                I had placed God on the back burner.  Today He is front
                and center in my life.  He was there all along – HE never
                left.  It was me who left and was running away from My
                Lord and Savior.  What a blessing it is that He never
                gave up on me - even after I had given up on myself.  Faith
                Home is a home to rest, repent and reconnect with
                Jesus.  With LOVE in my heart.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <IKImage
                  className="w-9 h-9 rounded-full"
                  path="/kristi.png"
                />
              </IKContext>
              <div className="space-y-0.5 font-medium dark:text-white text-left">
                <div>Kristi</div>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

export default Testimonials;
