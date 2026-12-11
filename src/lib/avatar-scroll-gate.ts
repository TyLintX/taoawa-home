export const AVATAR_FAST_SCROLL_PX_PER_MS = 1
export const AVATAR_SCROLL_RESUME_DELAY_MS = 450

/** Tracks fast scroll bursts and freezes obstacle-based placement until scrolling settles. */
export class AvatarScrollGate {
  private previous?: { y: number; time: number }
  private frozenUntil = 0

  onScroll(y: number, time: number): boolean {
    const previous = this.previous
    this.previous = { y, time }
    if (previous) {
      const elapsed = time - previous.time
      const speed = elapsed > 0 ? Math.abs(y - previous.y) / elapsed : 0
      if (speed >= AVATAR_FAST_SCROLL_PX_PER_MS) this.hold(time)
    }
    return this.isFrozen(time)
  }

  hold(time: number): void {
    this.frozenUntil = Math.max(this.frozenUntil, time + AVATAR_SCROLL_RESUME_DELAY_MS)
  }

  isFrozen(time: number): boolean {
    return time < this.frozenUntil
  }
}
