"use client"

// The older Hana Spline scene and SplineHeader are commented out in the hero.
// The live header is the static cover photo.
// import { useState } from "react"
// import Script from "next/script"
import { Footer } from "@/components/footer"
import { HeroIntro } from "@/components/home/hero-intro"
import { AlphaCountdown } from "@/components/home/alpha-countdown"
// import { SplineHeader } from "@/components/home/spline-header"
import { PhoneFan } from "@/components/home/phone-showcase"
import { ScrollHint } from "@/components/home/scroll-hint"
import { FeatureBento } from "@/components/home/feature-bento"
import { ScrollSmootherWrapper } from "@/components/scroll-smoother"

export default function Home() {
  // const [splineLoaded, setSplineLoaded] = useState(false)
  // const [splineError, setSplineError] = useState(false)



  return (
    <ScrollSmootherWrapper>
      {/* --spline-h: height of the Spline backdrop. --phone-h: height of the hero phones (they fade out at the bottom). */}
      <main className="relative min-h-screen [--phone-h:min(46vh,520px)] [--spline-h:76vh] [--header-h:max(61.87vw,760px)]">
        {/* Hero fills the first screen. Copy sits up top; the phones rest on the bottom edge. */}
        <div className="relative flex min-h-screen w-full flex-col overflow-x-clip">
          {/* <div className="pointer-events-none absolute inset-x-0 top-[12dvh] z-30 flex justify-center"> */}
          {/* Spline backdrop: disabled for now. To bring it back, uncomment this, the imports and the
              state above, and restore the headline padding below to
              pt-[clamp(186px,calc(var(--spline-h)*0.4-64px),236px)] (it clears the scene's logo).
          <Script 
            type="module" 
            src="https://cdn.spline.design/@splinetool/hana-viewer@1.0.57/hana-viewer.js"
            strategy="afterInteractive"
            crossOrigin="anonymous"
            onLoad={() => {
              setSplineLoaded(true);
              // Add error handling for the hana-viewer element
              setTimeout(() => {
                const viewer = document.querySelector('hana-viewer');
                if (viewer) {
                  viewer.addEventListener('error', () => setSplineError(true));
                }
              }, 1000);
            }}
            onError={() => {
              setSplineError(true);
            }}
          />
          {!splineError && splineLoaded ? (
            <div 
              className="absolute inset-x-0 -top-16 h-[var(--spline-h)]"
              dangerouslySetInnerHTML={{ 
                __html: '<hana-viewer url="https://prod.spline.design/ZzY5p7kxLBdROiqY-hxL/scene.hanacode" style="width: 100%; height: 100%; display: block;"></hana-viewer>' 
              }} 
            />
          ) : null}
          */}

          {/* Cover banner. The nav floats over the top of it. The Spline header (SplineHeader) is
              off for now; to bring it back, swap this img for
              <SplineHeader className="absolute inset-x-0 top-[calc(108px-var(--header-h)*0.15)]" />
              and give the content below pt-[calc(var(--header-h)*0.04+96px)] instead of the -mt. */}
          <img
            src="/dripdrop-cover.jpg"
            alt=""
            className="pointer-events-none block h-64 w-full select-none object-fill [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.72)_18%,transparent_78%)] sm:h-80 md:h-96"
          />

          {/* Content under the cover (the text and button animate in; the phones don't) */}
          <div className="relative -mt-40 flex flex-1 flex-col pointer-events-none sm:-mt-52 md:-mt-64">
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 text-center">
              {/* Headline, subheader and CTA with the GSAP intro */}
              <HeroIntro />
            </div>

            <div className="flex flex-col items-center">
              <PhoneFan />
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 z-20 -translate-y-full"
            style={{ top: 'calc(100dvh - 2.5dvh)' }}
          >
            <ScrollHint>
              <div className="mt-1 flex justify-center">
                <AlphaCountdown />
              </div>
            </ScrollHint>
          </div>
        </div>

        <FeatureBento />

        <Footer />
      </main>
    </ScrollSmootherWrapper>
  )
}