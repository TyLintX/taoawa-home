export const AVATAR_SCROLL_RESUME_DELAY_MS = 700
export const AVATAR_SCROLL_END_GRACE_MS = 150
export const AVATAR_SCROLL_SILENCE_FALLBACK_MS = 2500

/** Keep placement frozen through sparse touch/inertial scroll events. */
export class AvatarScrollGate {
  private frozenUntil = 0
  private lastScrollAt = Number.NEGATIVE_INFINITY
  private scrollActive = false

  onScroll(_y: number, time: number): boolean {
    this.scrollActive = true
    this.lastScrollAt = time
    this.hold(time)
    return this.isFrozen(time)
  }

  onScrollEnd(time: number): void {
    this.scrollActive = false
    this.frozenUntil = time + AVATAR_SCROLL_END_GRACE_MS
  }

  hold(time: number): void {
    this.frozenUntil = Math.max(this.frozenUntil, time + AVATAR_SCROLL_RESUME_DELAY_MS)
  }

  isScrollActive(time: number): boolean {
    if (this.scrollActive && time - this.lastScrollAt >= AVATAR_SCROLL_SILENCE_FALLBACK_MS) {
      this.scrollActive = false
    }
    return this.scrollActive
  }

  silenceRemaining(time: number): number {
    return this.isScrollActive(time)
      ? Math.max(0, AVATAR_SCROLL_SILENCE_FALLBACK_MS - (time - this.lastScrollAt))
      : 0
  }

  holdRemaining(time: number): number {
    return Math.max(0, this.frozenUntil - time)
  }

  isFrozen(time: number): boolean {
    return this.isScrollActive(time) || time < this.frozenUntil
  }
}
