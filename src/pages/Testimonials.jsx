import React from "react";
import { IKContext, IKImage } from "imagekitio-react";
import LazyLoad from "react-lazyload";

export default function Testimonials() {
  return (
    <section className="bg-white dark:bg-gray-800 min-h-screen">
      <div className="py-8 px-4 mx-auto max-w-screen-xl text-center lg:py-16 lg:px-6">
        <div className="mx-auto max-w-screen-sm">
          <h2 className="mb-4 text-4xl tracking-tight font-extrabold text-gray-900 dark:text-white">
            Testimonials
          </h2>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Psalm 66:16
          </h3>
          <p className="mb-8 font-light text-gray-600 lg:mb-16 sm:text-xl dark:text-gray-400">
            Come and hear, all you who fear God, and I will tell what he has
            done for my soul.
          </p>
        </div>
        <div className="grid mb-8 lg:mb-12 lg:grid-cols-2">
          <figure className="flex flex-col justify-center items-center p-4 text-center bg-gray-50 border-b border-gray-200 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-600 dark:text-gray-400 text-xl">
              <p className="my-4 text-left">
                I have been at Faith home for a year and a half. My life has
                changed so much for the better. I&#39;ve truly got a close
                relationship with the Lord, more so than I ever thought. Being
                at Faith home have allowed me to really know what it is to have
                people in my life that love me. The other women that are here
                are like my sisters. Amy is amazing. She just radiates the Lord
                and everything she does. There are so many resources here that
                have been available to me such as clothes food, clothes and
                financial aid and so much more. I love living here and I&#39;m
                through the grateful for this chapter in my life. I&#39;m happy
                that I&#39;ve ever been because I have a peace in my life now
                since I have learned how much the lord loves me. I never felt
                worthy before but I do now. I feel like this is my home for now
                and I love helping out and doing whatever I can. I would
                recommend Faith home very highly to anybody that&#39;s
                interesting coming here. I&#39;m very very grateful to Amy and
                the board for all their help. I have support here that I never
                thought was available. I can&#39;t say enough about this home .
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <LazyLoad height={100}>
                  <IKImage
                    className="w-15 rounded-full mx-auto"
                    path="/stacie.png"
                    srcSet={[
                      {
                        src: "/stacie.png",
                        width: 100,
                      },
                      {
                        src: "/stacie@2x.png",
                        width: 200,
                      },
                      {
                        src: "/stacie@3x.png",
                        width: 300,
                      },
                    ]}
                    sizes="(max-width: 600px) 100px, 200px"
                  />
                </LazyLoad>
              </IKContext>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-600 dark:text-gray-400 text-xl">
              <p className="my-4 text-left">
                I was in a terrible place when I came to Faith home. It was a
                God-send and saved my life. Faith home has allowed me to get
                closer to God and to become a better person. The person that God
                meant me to be. I&apos;m so thankful that Faith Home was here to
                help me get my life together. I don&apos;t know what I would
                have done without these women. Amy is an amazing mentor, and she
                has taught me so many things including how to pray. I know that
                God brought me here, and he is shaping me into the woman he
                meant me to be.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <LazyLoad height={100}>
                  <IKImage
                    className="w-15 rounded-full mx-auto"
                    path="/rachel.png"
                    srcSet={[
                      {
                        src: "/rachel.png",
                        width: 100,
                      },
                      {
                        src: "/rachel@2x.png",
                        width: 200,
                      },
                      {
                        src: "/rachel@3x.png",
                        width: 300,
                      },
                    ]}
                    sizes="(max-width: 600px) 100px, 200px"
                  />
                </LazyLoad>
              </IKContext>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 md:p-12 dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-600 dark:text-gray-400 text-xl">
              <p className="my-4 text-left">
                Over the last 24 years I have been on a journey that was full of
                ups and downs. It was during the lows in my life I reached out
                for God. The relationship I had with my God was scattered, at
                best. Deep down I had thirst to find out more about
                Christianity. Every time I would try to grow in my relationship
                with Christ – the devil would reek havoc in my life - which
                intern scared me away from learning about My God. I was not
                equipped with the knowledge nor the spiritual warfare ability
                needed to move forward in Christ. It has only been through the
                power of Jesus and my growing faith this past year that I have
                been able to build my relationship with the most important
                miraculous being - my God, Jesus Christ, the Faithful Son and
                the holy spirit.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <LazyLoad height={100}>
                  <IKImage
                    className="w-15 rounded-full mx-auto"
                    path="/toni.png"
                    srcSet={[
                      {
                        src: "/toni.png",
                        width: 100,
                      },
                      {
                        src: "/toni@2x.png",
                        width: 200,
                      },
                      {
                        src: "/toni@3x.png",
                        width: 300,
                      },
                    ]}
                    sizes="(max-width: 600px) 100px, 200px"
                  />
                </LazyLoad>
              </IKContext>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 lg:border-b-0 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-600 dark:text-gray-400 text-xl">
              <p className="my-4 text-left">
                The Lord has greatly changed my life. Because of Him I have a
                home to be still in and God gave me a good job. I have
                relationships with family and friends again. I am grateful to
                God and Faith Home for allowing me to have this time and place
                to grow and become a woman of integrity. Mostly – I am thankful
                for my relationship with Jesus Christ, My Savior. What a unique
                opportunity & blessing this home is! Unfortunately, while in my
                flesh, I had placed God on the back burner. Today He is front
                and center in my life. He was there all along – HE never left.
                It was me who left and was running away from My Lord and Savior.
                What a blessing it is that He never gave up on me - even after I
                had given up on myself. Faith Home is a home to rest, repent and
                reconnect with Jesus. With LOVE in my heart.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <LazyLoad height={100}>
                  <IKImage
                    className="w-15 rounded-full mx-auto"
                    path="/kristi.png"
                    srcSet={[
                      {
                        src: "/kristi.png",
                        width: 100,
                      },
                      {
                        src: "/kristi@2x.png",
                        width: 200,
                      },
                      {
                        src: "/kristi@3x.png",
                        width: 300,
                      },
                    ]}
                    sizes="(max-width: 600px) 100px, 200px"
                  />
                </LazyLoad>
              </IKContext>
            </figcaption>
          </figure>
          <figure className="flex flex-col justify-center items-center p-8 text-center bg-gray-50 border-b border-gray-200 lg:border-b-0 md:p-12 lg:border-r dark:bg-gray-800 dark:border-gray-700">
            <blockquote className="mx-auto mb-8 max-w-2xl text-gray-600 dark:text-gray-400 text-xl">
              <p className="my-4 text-left">
                I was born and raised in a Christian family here in Austin,
                Texas, with a mom, a dad, and a little brother who was born just
                two years after me. My childhood took an unexpected and tragic
                turn when my father passed away right as I entered high school,
                at only 14 years old. From 14 to 18 years old, I was on a dark
                and miserable journey leading to nowhere other than death. I
                abused substances, disobeyed my mother, and lost faith in the
                Lord completely. After experiencing so much pain at such a young
                age and going against everything I was taught growing up, I no
                longer believed in God. When I was only 18 years old, I found
                recovery. I was 19 years old when I gave birth to my beautiful
                daughter, Carter. She brought me back to life. The shell of a
                person I was as an adolescent began to heal. I worked to rebuild
                my relationship with my mother, something I missed and longed
                for. This healed a part of my inner child that was in so much
                pain from the loss of my father. But something always felt empty
                in my heart; there was a longing that was always present. Over
                the last year, I have studied the Bible, prayed, and found the
                Lord again. It has not always been an easy road, but it has
                always been worth it. I have complete faith in the Lord
                regarding all aspects of my life. I give credit to Jesus Christ,
                not only for where I am today as a daughter, sister, and mother
                but simply for me being alive and feeling fulfilled. I no longer
                have that hole in my heart. I feel joy and peace in times I once
                felt empty and lonely. At the age of 22, I submitted myself to
                the Lord, and He has provided beyond what I could have ever
                hoped or imagined. I have infinite love and admiration for my
                mother, who is my best friend, Amy Crawford, Beth Neely, and my
                amazing daughter. She is only 3 and a half years old, but she
                has changed me in indescribable ways. I outwardly want to
                express my love for the Lord and my faithfulness in His word. My
                love for Him will always serve as a reminder that I was brought
                out of the pits of hell by my faith in Jesus Christ, and I do
                not have to go back there.
              </p>
            </blockquote>
            <figcaption className="flex justify-center items-center space-x-3">
              <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx">
                <LazyLoad height={100}>
                  <IKImage
                    className="w-15 rounded-full mx-auto"
                    path="/mckenna.jpg"
                    srcSet={[
                      {
                        src: "/mckenna.jpg",
                        width: 100,
                      },
                      {
                        src: "/mckenna@2x.jpg",
                        width: 200,
                      },
                      {
                        src: "/mckenna@3x.jpg",
                        width: 300,
                      },
                    ]}
                    sizes="(max-width: 600px) 100px, 200px"
                  />
                </LazyLoad>
              </IKContext>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
