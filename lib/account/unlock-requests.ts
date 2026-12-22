/**
 * Asking the UI to unlock the account's phrase on this device. Kept free of key code so the
 * signer can raise it without an import cycle.
 */

/** A signature needs the phrase key and it isn't on this device. */
export class PhraseRequiredError extends Error {
  constructor() {
    super('Add your recovery phrase on this device to sign.')
    this.name = 'PhraseRequiredError'
  }
}

/** Fired once the phrase is unlocked here, so callers can retry what needed it. */
export const ACCOUNT_UNLOCKED_EVENT = 'dripdrop-account-unlocked'

const listeners = new Set<() => void>()

export function subscribeAccountUnlockRequests(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Open the unlock dialog (passkey or recovery phrase), even if the user skipped it earlier. */
export function requestAccountUnlock(): void {
  listeners.forEach((listener) => listener())
}

export function notifyAccountUnlocked(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ACCOUNT_UNLOCKED_EVENT))
}
