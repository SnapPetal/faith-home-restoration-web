import React from 'react';
import { IKContext, IKImage } from 'imagekitio-react';
import 'react-responsive-carousel/lib/styles/carousel.min.css'; // requires a loader
import { Carousel } from 'react-responsive-carousel';

function Testimonials() {
  return (
    <Carousel
      showArrows
      infiniteLoop
      showThumbs={false}
      showStatus={false}
      autoPlay
      interval={6100}
    >
      <div>
        <section className="p-6 md:p-12 text-center md:text-left shadow-lg rounded-md">
          <div className="flex justify-center">
            <div className="max-w-6xl">
              <div className="block p-9 rounded-lg shadow-lg bg-white m-4">
                <div className="md:flex md:flex-row">
                  <div
                    className="md:w-96 w-36 flex justify-center items-center mb-6 lg:mb-0 mx-auto md:mx-0"
                  >
                    <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                      <IKImage
                        className="rounded-full shadow-md"
                        path="/rachel.jpg"
                        transformation={[{
                          width: '400',
                        }]}
                      />
                    </IKContext>
                  </div>
                  <div className="md:ml-6">
                    <p className="text-gray-500 font-light mb-6">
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
                    <p className="font-semibold text-xl mb-2 text-gray-800">Rachel</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div>
        <section className="p-6 md:p-12 text-center md:text-left shadow-lg rounded-md">
          <div className="flex justify-center">
            <div className="max-w-6xl">
              <div className="block p-6 rounded-lg shadow-lg bg-white m-4">
                <div className="md:flex md:flex-row">
                  <div
                    className="md:w-96 w-36 flex justify-center items-center mb-6 lg:mb-0 mx-auto md:mx-0"
                  >
                    <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                      <IKImage
                        className="rounded-full shadow-md"
                        path="/toni.png"
                        transformation={[{
                          width: '400',
                        }]}
                      />
                    </IKContext>
                  </div>
                  <div className="md:ml-6">
                    <p className="text-gray-500 font-light mb-6">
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
                      Faithful Son and the holy spirit.  After 24 years I have finally been
                      able to build, grow and learn who this man was, that sacrificed himself
                      for my sins and to give me eternal life and healing.  Through the
                      trust & help of Faith Home I am able to put on the armor of Christ
                      daily and continue to move forward in my relationship with Christ and
                      become the women God has created me to be.
                    </p>
                    <p className="font-semibold text-xl mb-2 text-gray-800">Toni</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div>
        <section className="p-6 md:p-12 text-center md:text-left shadow-lg rounded-md">
          <div className="flex justify-center">
            <div className="max-w-6xl">
              <div className="block p-6 rounded-lg shadow-lg bg-white m-4">
                <div className="md:flex md:flex-row">
                  <div
                    className="md:w-96 w-36 flex justify-center items-center mb-6 lg:mb-0 mx-auto md:mx-0"
                  >
                    <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                      <IKImage
                        className="rounded-full shadow-md"
                        path="/kristi.png"
                        transformation={[{
                          width: '400',
                        }]}
                      />
                    </IKContext>
                  </div>
                  <div className="md:ml-6">
                    <p className="text-gray-500 font-light mb-6">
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
                    <p className="font-semibold text-xl mb-2 text-gray-800">Kristi</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Carousel>
  );
}
export default Testimonials;
