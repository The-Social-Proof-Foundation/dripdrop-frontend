'use client'

import { useRef, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'

import { HomeWaitlistCta } from '@/components/waitlist/home-waitlist-cta'
import { AlphaCountdown } from '@/components/home/alpha-countdown'
import { getVideoDurationLabel } from '@/lib/video-config'
import { cn } from '@/lib/utils'

gsap.registerPlugin(SplitText, useGSAP)

/**
 * Inline media in the headline. Drop files in /public and set the paths:
 * - HERO_CLIPS: the mini player's short vertical loop (mp4/webm, muted). Until a src is set,
 *   a gradient tile with a looping progress bar stands in.
 * - MEMOJIS: 1 to 3 Memoji avatars (png with transparency). Until an image is set, its emoji stands in.
 */
const HERO_CLIPS: { src: string | null; poster?: string; placeholder: string }[] = [
  { src: '/hero-clip.mp4', placeholder: 'from-[#9835EB] to-[#2938DC]' },
]

const MEMOJIS: { src?: string; emoji: string; bg: string }[] = [
  { emoji: '🤩', bg: 'bg-amber-300' },
  { emoji: '😎', bg: 'bg-sky-300' },
]

/**
 * Hero headline, subheader and call to action, introduced with one GSAP timeline:
 *   1. the headline's words and inline media roll up into their line's box, one after another,
 *   2. "Fun" and its party emoji hop together once they land (the emoji keeps wiggling now and then),
 *   3. the subheader slides up line by line while the hop plays,
 *   4. the button springs in last.
 * The headline is split in markup (see Piece), not by SplitText, so the inline media stays in flow.
 * Reduced motion: a plain fade. The block starts hidden (visibility) so nothing flashes before it.
 */
export function HeroIntro() {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set('[data-hero-underline]', { strokeDashoffset: 0 })
        gsap.to(root.current, {
          autoAlpha: 1,
          duration: 0.6,
          ease: 'power1.out',
          onComplete: () => {
            if (root.current) root.current.dataset.heroReady = '1'
          },
        })
      })

      mm.add('(prefers-reduced-motion: no-preference)', (ctx) => {
        let sub: SplitText | undefined

        // Measure the subheader's lines after fonts load, so breaks match the real font.
        // ctx.add keeps the async-built timeline in this context, so it is reverted on unmount.
        document.fonts.ready.then(() => {
          if (!root.current?.isConnected) return
          ctx.add(() => {
          const el = root.current
          if (!el) return
          // The headline is pre-split in markup: every word and media piece sits in its own box
          // (`data-hero-mask`), in reading order, so nothing leaves the normal text flow.
          const pieces = gsap.utils.toArray<HTMLElement>('[data-hero-piece]', el)
          const masks = gsap.utils.toArray<HTMLElement>('[data-hero-mask]', el)
          const funChars = gsap.utils.toArray<HTMLElement>('[data-hero-fun-char]', el)
          const emoji = el.querySelector<HTMLElement>('[data-hero-emoji]')
          sub = SplitText.create('[data-hero-sub]', { type: 'lines', mask: 'lines' })

          const tl = gsap.timeline({
            delay: 0.05,
            onComplete: () => {
              el.dataset.heroReady = '1'
            },
          })
          tl.set(el, { autoAlpha: 1 })
            .from(pieces, {
              yPercent: 110,
              rotate: 4,
              transformOrigin: '0% 100%',
              duration: 0.5,
              ease: 'power4.out',
              stagger: 0.04,
            })
            // Open the boxes so "Fun" and the emoji can hop above their line.
            .set(masks, { overflow: 'visible' })
            // "Economy" stamps itself down at an angle once it lands.
            .to(
              '[data-hero-economy]',
              { rotate: -2.5, duration: 0.45, ease: 'back.out(4)' },
              '-=0.05',
            )
            .addLabel('hop', '-=0.65')
            // A hand-drawn squiggle scribbles itself under "Most".
            .to('[data-hero-underline]', { strokeDashoffset: 0, duration: 0.55, ease: 'power2.inOut' }, 'hop-=0.15')
            .to(
              funChars,
              {
                y: -14,
                rotate: () => gsap.utils.random(-10, 10),
                duration: 0.14,
                ease: 'power2.out',
                stagger: 0.035,
                yoyo: true,
                repeat: 1,
              },
              'hop',
            )
            .to(
              emoji,
              { y: -16, rotate: 18, scale: 1.2, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 },
              'hop+=0.1',
            )
            .from(
              sub.lines,
              { yPercent: 100, autoAlpha: 0, duration: 0.45, ease: 'power3.out', stagger: 0.06 },
              'hop-=0.15',
            )
            .from(
              '[data-hero-cta]',
              { y: 18, scale: 0.7, autoAlpha: 0, duration: 0.7, ease: 'elastic.out(1, 0.6)' },
              '-=0.35',
            )

          // The party emoji wiggles now and then after the intro.
          if (emoji) {
            gsap
              .timeline({ repeat: -1, repeatDelay: 7, delay: tl.duration() + 3 })
              .to(emoji, { rotate: -14, duration: 0.1, ease: 'power1.inOut' })
              .to(emoji, { rotate: 14, duration: 0.12, ease: 'power1.inOut', yoyo: true, repeat: 3 })
              .to(emoji, { rotate: 0, duration: 0.15, ease: 'back.out(3)' })
          }

          // Placeholder player: only its progress bar moves, like a looping video.
          gsap.fromTo(
            '[data-hero-clip-bar]',
            { scaleX: 0 },
            { scaleX: 1, duration: 4, ease: 'none', repeat: -1, transformOrigin: '0% 50%' },
          )

          return () => {
            const instance = sub
            sub = undefined
            const element = instance?.elements?.[0]
            if (!instance || !element?.isConnected) return
            try {
              instance.revert()
            } catch {
              // React may already have detached the line wrappers.
            }
          }
        })
        })
      })
    },
    { scope: root },
  )

  return (
    <div ref={root} className="invisible flex flex-col items-center">
      <div className="mb-4 flex w-full flex-col items-center">
        <AlphaCountdown />
        <h1
          data-hero-title
          aria-label="The Most Fun Short-Form Social Video Economy"
          className="pointer-events-auto mx-auto w-full max-w-5xl select-text font-sans text-[clamp(1.15rem,calc((100vw-2.75rem)/15.5),4.5rem)] font-semibold leading-[1.12] tracking-tight text-foreground"
        >
          <span aria-hidden>
            <span className="block whitespace-nowrap">
            <Piece>The</Piece>{' '}
            <Piece>
              <span className="relative inline-block">
                Most
                <svg
                  aria-hidden
                  viewBox="0 0 180 24"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute -bottom-[0.14em] left-[-0.04em] h-[0.26em] w-[calc(100%+0.08em)] overflow-visible"
                >
                  <defs>
                    <linearGradient id="hero-brand-underline" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#9835EB" />
                      <stop offset="100%" stopColor="#2938DC" />
                    </linearGradient>
                  </defs>
                  <path
                    data-hero-underline
                    d="M4 14 C 22 4, 34 22, 52 12 S 82 4, 100 13 S 130 22, 148 11 S 170 6, 176 10"
                    fill="none"
                    stroke="url(#hero-brand-underline)"
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={1}
                    style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
                  />
                </svg>
              </span>
            </Piece>{' '}
            <Piece>
              <span className="inline-block">
                {'Fun'.split('').map((c, i) => (
                  <span key={i} data-hero-fun-char className="inline-block">
                    {c}
                  </span>
                ))}
              </span>
            </Piece>
            <Piece className="ml-[0.1em]">
              <span
                onPointerEnter={(event) =>
                  nudge(event.currentTarget, { y: -10, scale: 1.18 }, { y: 0, scale: 1 })
                }
                className="inline-block cursor-pointer"
              >
                <span data-hero-emoji className="inline-block text-[0.85em] leading-none">
                  🥳
                </span>
              </span>
            </Piece>{' '}
            <Piece>Short-Form</Piece>{' '}
            <Piece>
              <HeroClip index={0} />
            </Piece>
            </span>
            <span className="block whitespace-nowrap">
              <Piece>
                <MemojiStack />
              </Piece>{' '}
              <Piece>Social</Piece> <Piece>Video</Piece>{' '}
              <Piece>
                <span
                  data-hero-economy
                  onPointerEnter={(event) =>
                    nudge(event.currentTarget, { rotate: -7, scale: 1.06 }, { rotate: -2.5, scale: 1 })
                  }
                  className="inline-block cursor-pointer rounded-[0.2em] bg-gradient-to-r from-[#9835EB] to-[#2938DC] px-[0.2em] pb-[0.1em] pt-[0.02em] leading-[1.02] text-white"
                >
                  Economy
                </span>
              </Piece>
            </span>
          </span>
        </h1>

        <p
          data-hero-sub
          className="pointer-events-auto mx-auto mt-5 select-text px-2 font-sans text-sm font-semibold text-muted-foreground [text-wrap:pretty] sm:text-base"
        >
          <span className="block sm:whitespace-nowrap">
            We&apos;re building the most fun {getVideoDurationLabel()} video economy, all on-chain.
          </span>
          <span className="block sm:whitespace-nowrap">
            Featuring Social Proof Tokens, fair ownership, & unlimited ways to earn.
          </span>
        </p>
      </div>

      <div data-hero-cta className="pointer-events-auto flex flex-col items-center gap-4 pb-10">
        <HomeWaitlistCta />
      </div>
    </div>
  )
}

/**
 * One word or media piece of the headline in its own clipping box: the piece rolls up into the
 * box. Boxes are inline-blocks aligned to the text's middle, so media lines up with the words.
 */
function Piece({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span data-hero-mask className={cn('inline-block overflow-hidden py-[0.04em] align-middle', className)}>
      <span data-hero-piece className="inline-block">
        {children}
      </span>
    </span>
  )
}

/** A short hover motion that waits until the intro has finished, and does not replay it. */
function nudge(el: HTMLElement, peak: gsap.TweenVars, rest: gsap.TweenVars) {
  if (!el.closest('[data-hero-ready]') || el.dataset.hovering === '1') return
  el.dataset.hovering = '1'
  const clear = () => {
    delete el.dataset.hovering
  }
  gsap
    .timeline({ onComplete: clear, onInterrupt: clear })
    .to(el, { ...peak, duration: 0.16, ease: 'power2.out' })
    .to(el, { ...rest, duration: 0.3, ease: 'back.out(2.2)' })
}

/** Mini player after "Short-Form": the clip loops, and a bar along the bottom tracks each play. */
function HeroClip({ index }: { index: number }) {
  const clip = HERO_CLIPS[index] ?? HERO_CLIPS[0]
  const barRef = useRef<HTMLSpanElement>(null)

  const onTimeUpdate = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget
    const bar = barRef.current
    if (!bar || !video.duration) return
    bar.style.transform = `scaleX(${video.currentTime / video.duration})`
  }

  return (
    <span
      aria-hidden
      onPointerEnter={(event) =>
        nudge(event.currentTarget, { scale: 1.14, y: '0.02em' }, { scale: 1, y: '0.12em' })
      }
      className="relative block h-[0.95em] w-[0.56em] translate-y-[0.12em] cursor-pointer overflow-hidden rounded-[0.12em] shadow-md ring-1 ring-foreground/10"
    >
      {clip.src ? (
        <>
          <video
            src={clip.src}
            poster={clip.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onTimeUpdate={onTimeUpdate}
            className="h-full w-full object-cover object-center"
          />
          <span className="pointer-events-none absolute inset-x-[0.06em] bottom-[0.06em] h-[0.045em] overflow-hidden rounded-full bg-white/35">
            <span ref={barRef} className="block h-full w-full origin-left scale-x-0 rounded-full bg-white" />
          </span>
        </>
      ) : (
        <>
          <span className={cn('absolute inset-0 bg-gradient-to-br', clip.placeholder)} />
          <span className="absolute left-[calc(50%-0.065em)] top-1/2 -translate-y-1/2 border-y-[0.08em] border-l-[0.13em] border-y-transparent border-l-white/90" />
          <span className="absolute inset-x-[0.06em] bottom-[0.06em] h-[0.03em] overflow-hidden rounded-full bg-white/30">
            <span data-hero-clip-bar className="block h-full w-full origin-left rounded-full bg-white" />
          </span>
        </>
      )}
    </span>
  )
}

/** 1 to 3 overlapping Memoji avatars before "Social". Hover swaps neighbors past each other without changing who is in front. */
function MemojiStack() {
  const stack = useRef<HTMLSpanElement>(null)

  const swap = (event: PointerEvent<HTMLSpanElement>) => {
    const avatars = stack.current?.querySelectorAll<HTMLElement>('[data-hero-memoji]')
    if (!avatars || avatars.length < 2) return
    const list = [...avatars]
    if (list.some((avatar) => gsap.isTweening(avatar))) return
    const hovered = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-hero-memoji]')
    const index = hovered ? list.indexOf(hovered) : 0
    const current = list[index] ?? list[0]
    const neighbor = list[index + 1] ?? list[index - 1]
    if (!neighbor) return
    const delta = neighbor.offsetLeft - current.offsetLeft
    gsap
      .timeline({ overwrite: 'auto' })
      .to(current, { x: delta, duration: 0.34, ease: 'power2.inOut' }, 0)
      .to(neighbor, { x: -delta, duration: 0.34, ease: 'power2.inOut' }, 0)
      .to([current, neighbor], { x: 0, duration: 0.34, ease: 'power2.inOut' }, 0.38)
  }

  return (
    <span ref={stack} aria-hidden className="flex" onPointerEnter={swap}>
      {MEMOJIS.slice(0, 3).map((m, i) => (
        <span
          key={i}
          data-hero-memoji
          className={cn(
            'relative inline-flex h-[0.75em] w-[0.75em] cursor-pointer items-center justify-center overflow-hidden rounded-full ring-[0.05em] ring-background',
            m.bg,
            i > 0 && '-ml-[0.28em]',
          )}
          style={{ zIndex: MEMOJIS.length - i }}
        >
          {m.src ? (
            // eslint-disable-next-line @next/next/no-img-element -- small static avatar
            <img src={m.src} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-[0.6em] leading-none">{m.emoji}</span>
          )}
        </span>
      ))}
    </span>
  )
}
