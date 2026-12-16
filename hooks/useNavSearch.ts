'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  DripdropApiError,
  clearRecentSearches,
  fetchRecentSearches,
  recordRecentSearch,
  searchUsers,
  type SearchUser,
} from '@/lib/dripdrop-api'

/** Same thresholds as mysocial-frontend's nav search. */
const MIN_QUERY = 2
const DEBOUNCE_MS = 400
/** Fetch a wider pool than we show, so ranking can pull the best matches into view. */
const FETCH_LIMIT = 25
const SHOW_LIMIT = 10

/**
 * Relevance tier for a result (lower is better): exact handle/name, then prefix, then a word in
 * the name starting with the query, then substring hits, with bio-only matches last.
 */
function relevance(user: SearchUser, q: string): number {
  const username = user.username?.trim().toLowerCase() ?? ''
  const name = user.fullName?.trim().toLowerCase() ?? ''
  const wallet = user.walletAddress.toLowerCase()
  if (username === q || name === q || wallet === q) return 0
  if (username.startsWith(q)) return 1
  if (name.startsWith(q)) return 2
  if (name.split(/[\s._-]+/).some((w) => w.startsWith(q))) return 3
  if (username.includes(q)) return 4
  if (name.includes(q)) return 5
  if (wallet.includes(q)) return 6
  if (user.bio?.toLowerCase().includes(q)) return 7
  return 8
}

function rankByRelevance(users: SearchUser[], query: string): SearchUser[] {
  const q = query.trim().replace(/^@/, '').trim().toLowerCase()
  if (!q) return users
  // Array.prototype.sort is stable, so ties keep the backend's order.
  return users
    .map((user) => ({ user, score: relevance(user, q) }))
    .sort((a, b) => a.score - b.score)
    .map(({ user }) => user)
}

export type NavSearchNotice = 'signin' | 'waitlist' | 'error' | null

function noticeFor(err: unknown): NavSearchNotice {
  if (err instanceof DripdropApiError) {
    if (err.status === 401) return 'signin'
    if (err.status === 403) return 'waitlist'
  }
  return 'error'
}

/**
 * Nav people search against the DripDrop backend (`GET /discover/search`). With fewer than two
 * characters and the field focused, the user's recent searches show instead (shared with iOS).
 */
export function useNavSearch(active: boolean) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchUser[]>([])
  const [recent, setRecent] = useState<SearchUser[]>([])
  const [recentLoading, setRecentLoading] = useState(false)
  const [recentLoaded, setRecentLoaded] = useState(false)
  const [recentHasMore, setRecentHasMore] = useState(false)
  const [recentLoadingMore, setRecentLoadingMore] = useState(false)
  const recentPage = useRef(1)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [notice, setNotice] = useState<NavSearchNotice>(null)

  const trimmed = query.trim()
  const shortQuery = trimmed.length < MIN_QUERY

  useEffect(() => {
    if (shortQuery) {
      setResults([])
      setSearched(false)
      setLoading(false)
      setNotice(null)
      return
    }
    setLoading(true)
    const controller = new AbortController()
    const id = window.setTimeout(() => {
      searchUsers(trimmed, { limit: FETCH_LIMIT, signal: controller.signal })
        .then((users) => {
          setResults(rankByRelevance(users, trimmed).slice(0, SHOW_LIMIT))
          setNotice(null)
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          setResults([])
          setNotice(noticeFor(err))
        })
        .finally(() => {
          if (controller.signal.aborted) return
          setLoading(false)
          setSearched(true)
        })
    }, DEBOUNCE_MS)
    return () => {
      controller.abort()
      window.clearTimeout(id)
    }
  }, [trimmed, shortQuery])

  // Recents reload every time the field gains focus (mysocial-frontend), so picks made in the
  // iOS app show up too. Rows already shown stay while the refresh runs.
  useEffect(() => {
    if (!active) return
    let cancelled = false
    setRecentLoading(true)
    fetchRecentSearches(1)
      .then(({ users, hasMore }) => {
        if (cancelled) return
        recentPage.current = 1
        setRecent(users)
        setRecentHasMore(hasMore)
      })
      .catch(() => {
        if (!cancelled) setRecentHasMore(false)
      })
      .finally(() => {
        if (cancelled) return
        setRecentLoading(false)
        setRecentLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [active])

  const loadMoreRecent = useCallback(() => {
    if (!recentHasMore || recentLoadingMore) return
    setRecentLoadingMore(true)
    const next = recentPage.current + 1
    fetchRecentSearches(next)
      .then(({ users, hasMore }) => {
        recentPage.current = next
        setRecent((prev) => [
          ...prev,
          ...users.filter((u) => !prev.some((p) => p.walletAddress === u.walletAddress)),
        ])
        setRecentHasMore(hasMore)
      })
      .catch(() => {})
      .finally(() => setRecentLoadingMore(false))
  }, [recentHasMore, recentLoadingMore])

  const remember = useCallback((user: SearchUser) => {
    setRecent((prev) => [user, ...prev.filter((u) => u.walletAddress !== user.walletAddress)])
    void recordRecentSearch(user).catch(() => {})
  }, [])

  const clearRecent = useCallback(() => {
    const previous = recent
    const previousHasMore = recentHasMore
    setRecent([])
    setRecentHasMore(false)
    void clearRecentSearches().catch(() => {
      setRecent(previous)
      setRecentHasMore(previousHasMore)
      toast.error('Could not clear search history')
    })
  }, [recent, recentHasMore])

  /** Empty or one-character query: the dropdown is the recents panel. */
  const showingRecent = shortQuery
  return {
    query,
    setQuery,
    shortQuery,
    /** Rows in the dropdown: recent searches for a short query, otherwise results. */
    items: shortQuery ? recent : results,
    showingRecent,
    loading: !shortQuery && loading,
    searched: !shortQuery && searched,
    notice: shortQuery ? null : notice,
    /** First load with nothing to show yet: placeholder rows. */
    recentLoading: shortQuery && recentLoading && recent.length === 0,
    /** Loaded and empty: the "No Recent Searches" state. */
    recentEmpty: shortQuery && recentLoaded && !recentLoading && recent.length === 0,
    recentHasMore: shortQuery && recentHasMore,
    recentLoadingMore,
    loadMoreRecent,
    remember,
    clearRecent,
  }
}
