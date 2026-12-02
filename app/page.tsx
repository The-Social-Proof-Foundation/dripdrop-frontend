"use client"

// Spline backdrop is disabled for now (see the commented block in the hero).
// import { useState } from "react"
// import Script from "next/script"
import { Footer } from "@/components/footer"
import { HeroIntro } from "@/components/home/hero-intro"
import { PhoneFan } from "@/components/home/phone-showcase"
import { FeatureBento } from "@/components/home/feature-bento"
import { ScrollSmootherWrapper } from "@/components/scroll-smoother"

export default function Home() {
  // const [splineLoaded, setSplineLoaded] = useState(false)
  // const [splineError, setSplineError] = useState(false)



  return (
    <ScrollSmootherWrapper>
      {/* --spline-h: height of the Spline backdrop. --phone-h: height of the hero phones (they fade out at the bottom). */}
      <main className="relative min-h-screen [--phone-h:min(78vh,100vw,820px)] [--spline-h:76vh]">
        {/* Hero: Spline backdrop hugging the top, content and phones flowing over it */}
        <div className="relative w-full overflow-x-clip">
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
          
          {/* Content over the Spline scene (the text and button animate in; the phones don't) */}
          <div className="relative flex flex-col pointer-events-none">
            <div className="relative z-10 flex flex-col items-center px-4 pt-36 text-center md:pt-44">
              {/* Headline, subheader and CTA with the GSAP intro */}
              <HeroIntro />
            </div>

            {/* Mockups: full size, fading into the page at the bottom. */}
            <PhoneFan className="mt-14 h-[calc(var(--phone-h)*0.85)] md:mt-16" />
          </div>
        </div>

        <FeatureBento />

        <Footer />
      </main>
    </ScrollSmootherWrapper>
  )
}