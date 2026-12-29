import type { PublicGroupShare } from '@/lib/public-group-share'
import { largeGroupImage, memberLabel } from '@/lib/public-group-share'
import { OpenInAppTrigger } from '@/components/share/open-in-app-trigger'

export function PublicGroupShareScreen({ group }: { group: PublicGroupShare | null }) {
  if (!group) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-4">
        <h1 className="text-xl font-semibold text-white">Group chat not found</h1>
      </main>
    )
  }
  const avatar = largeGroupImage(group.avatarUrl)
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-black px-6 text-center text-white">
      <OpenInAppTrigger href={group.deepLink} />
      {avatar ? (
        <img src={avatar} alt="" className="h-28 w-28 rounded-full object-cover ring-4 ring-white/10" />
      ) : (
        <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-5xl font-bold">
          {group.name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <h1 className="mt-5 text-2xl font-semibold">{group.name}</h1>
      <p className="mt-1 text-[15px] text-white/60">
        {[group.handle ? `@${group.handle}` : null, memberLabel(group.memberCount)].filter(Boolean).join('  ')}
      </p>
      {group.rules ? <p className="mt-5 max-w-sm whitespace-pre-line text-[15px] text-white/85">{group.rules}</p> : null}
      <a
        href={group.deepLink}
        className="mt-8 rounded-full bg-white px-6 py-3 text-base font-semibold text-neutral-900 no-underline shadow-lg"
      >
        {group.joinOpen ? 'Join in DripDrop' : 'Open in DripDrop'}
      </a>
    </main>
  )
}
