'use client'

import type { ComponentType, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Coins, Heart, KeyRound, MessageCircle, Repeat2, Sparkles, TrendingUp, Users } from 'lucide-react'

import { TestFlightBadge } from '@/components/testflight-badge'
import { getVideoDurationLabel } from '@/lib/video-config'
import { cn } from '@/lib/utils'

/*
 * Home page building blocks below the phone fan: three pillars (connect & share → own → earn),
 * each a bento row with one big card and two small ones, then a closing call to action.
 * Wireframe stage: copy lives in PILLARS, and each `visual` slot is a placeholder for a
 * screenshot or animation later (set `image` to a /public path to drop one in).
 */

type Card = {
  title: string
  body: string
  icon: ComponentType<{ className?: string }>
  /** Optional screenshot for the big card's visual slot. */
  image?: string
}

type Pillar = {
  id: string
  step: string
  eyebrow: string
  heading: string
  intro: string
  accent: string
  glow: string
  feature: Card
  cards: [Card, Card]
}

const PILLARS: Pillar[] = [
  {
    id: 'share',
    step: '01',
    eyebrow: 'Connect & share',
    heading: 'Made for fun first.',
    intro: `Quick ${getVideoDurationLabel()} videos, real friends and a feed that feels alive.`,
    accent: 'text-pink-500',
    glow: 'from-pink-500/25 via-fuchsia-500/10',
    feature: {
      title: 'Post in seconds',
      body: 'Film, trim and drop a video before the moment passes. Short by design, so everything stays snappy.',
      icon: Sparkles,
    },
    cards: [
      { title: 'Your people', body: 'Follow friends and creators, and see what they are making right now.', icon: Users },
      { title: 'Talk back', body: 'Like, comment, repost and message without leaving the feed.', icon: MessageCircle },
    ],
  },
  {
    id: 'own',
    step: '02',
    eyebrow: 'Own',
    heading: 'Your profile. Your posts. Yours.',
    intro: 'Everything you make lives on-chain under your account, not locked inside an app.',
    accent: 'text-violet-500',
    glow: 'from-violet-500/25 via-indigo-500/10',
    feature: {
      title: 'Fair ownership',
      body: 'Your profile, followers and videos belong to you, and they travel with you across MySocial.',
      icon: KeyRound,
    },
    cards: [
      { title: 'One account', body: 'Sign in with Google or Apple. Your wallet is set up for you.', icon: Users },
      { title: 'Portable audience', body: 'Your social graph is yours to take anywhere on MySocial.', icon: Repeat2 },
    ],
  },
  {
    id: 'earn',
    step: '03',
    eyebrow: 'Earn',
    heading: 'Unlimited ways to earn.',
    intro: 'When people love what you post, you should share in it.',
    accent: 'text-amber-500',
    glow: 'from-amber-500/25 via-orange-500/10',
    feature: {
      title: 'Social Proof Tokens',
      body: 'Back the creators and posts you believe in early, and grow with them as they take off.',
      icon: TrendingUp,
    },
    cards: [
      { title: 'Tips', body: 'Fans can tip you directly on any video.', icon: Heart },
      { title: 'Rewards', body: 'Get rewarded for creating, curating and bringing friends.', icon: Coins },
    ],
  },
]

export function FeatureBento() {
  return (
    <section className="relative px-4 pb-32 pt-16 sm:px-6 md:pb-48 md:pt-24">
      <div className="mx-auto flex max-w-6xl flex-col gap-40 md:gap-60">
        {PILLARS.map((pillar, i) => (
          <PillarRow key={pillar.id} pillar={pillar} flip={i % 2 === 1} />
        ))}
        <ClosingCta />
      </div>
    </section>
  )
}

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  )
}

function PillarRow({ pillar, flip }: { pillar: Pillar; flip: boolean }) {
  return (
    <div id={pillar.id} className="flex flex-col gap-12 md:gap-16">
      <Reveal className="mx-auto max-w-2xl text-center">
        <p className={cn('font-sans text-sm font-semibold', pillar.accent)}>
          {pillar.step} · {pillar.eyebrow}
        </p>
        <h2 className="mt-3 font-sans text-3xl font-semibold tracking-tight text-foreground sm:text-4xl md:text-5xl">
          {pillar.heading}
        </h2>
        <p className="mt-4 font-sans text-base text-muted-foreground md:text-lg">{pillar.intro}</p>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-3 md:grid-rows-2">
        <Reveal className={cn('md:col-span-2 md:row-span-2 md:row-start-1', flip ? 'md:col-start-2' : 'md:col-start-1')}>
          <FeatureCard card={pillar.feature} pillar={pillar} />
        </Reveal>
        {pillar.cards.map((card, i) => (
          <Reveal
            key={card.title}
            delay={0.08 * (i + 1)}
            className={cn(i === 0 ? 'md:row-start-1' : 'md:row-start-2', flip ? 'md:col-start-1' : 'md:col-start-3')}
          >
            <SmallCard card={card} accent={pillar.accent} />
          </Reveal>
        ))}
      </div>
    </div>
  )
}

const CARD = 'h-full overflow-hidden rounded-3xl border border-border bg-card'

function FeatureCard({ card, pillar }: { card: Card; pillar: Pillar }) {
  return (
    <div className={cn(CARD, 'relative flex min-h-[420px] flex-col')}>
      <div aria-hidden className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent', pillar.glow)} />
      <div className="relative p-6 md:p-8">
        <card.icon className={cn('h-6 w-6', pillar.accent)} />
        <h3 className="mt-4 font-sans text-2xl font-semibold tracking-tight text-foreground">{card.title}</h3>
        <p className="mt-2 max-w-md font-sans text-sm text-muted-foreground md:text-base">{card.body}</p>
      </div>
      {/* Visual slot: screenshot or animation goes here. */}
      <div className="relative mx-6 mt-auto flex min-h-[200px] flex-1 items-end justify-center overflow-hidden rounded-t-2xl border border-b-0 border-border bg-background/60 md:mx-8">
        {card.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- placeholder slot, any asset
          <img src={card.image} alt="" className="h-full w-full object-cover object-top" />
        ) : (
          <span className="mb-auto mt-auto font-sans text-xs text-muted-foreground/60">Visual for “{card.title}”</span>
        )}
      </div>
    </div>
  )
}

function SmallCard({ card, accent }: { card: Card; accent: string }) {
  return (
    <div className={cn(CARD, 'flex min-h-[200px] flex-col p-6')}>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
        <card.icon className={cn('h-5 w-5', accent)} />
      </span>
      <h3 className="mt-auto pt-6 font-sans text-lg font-semibold text-foreground">{card.title}</h3>
      <p className="mt-1 font-sans text-sm text-muted-foreground">{card.body}</p>
    </div>
  )
}

function ClosingCta() {
  return (
    <Reveal>
      <div className={cn(CARD, 'relative px-6 py-16 text-center md:py-20')}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.25),transparent_60%)]"
        />
        <div className="relative flex flex-col items-center">
          <h2 className="max-w-2xl font-sans text-3xl font-semibold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Create. Own. Earn.
          </h2>
          <p className="mt-4 max-w-xl font-sans text-base text-muted-foreground md:text-lg">
            Get in early and help shape DripDrop.
          </p>
          {/* One button: the Get Started capsule carrying the TestFlight badge. */}
          <TestFlightBadge size="pill" className="mt-8" />
        </div>
      </div>
    </Reveal>
  )
}
