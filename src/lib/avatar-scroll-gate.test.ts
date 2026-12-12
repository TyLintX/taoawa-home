import assert from "node:assert/strict"
import { test } from "node:test"
import { AvatarScrollGate, AVATAR_SCROLL_END_GRACE_MS, AVATAR_SCROLL_RESUME_DELAY_MS, AVATAR_SCROLL_SILENCE_FALLBACK_MS } from "./avatar-scroll-gate.ts"

test("sparse touch scroll pulses remain frozen until scrollend or the silence fallback", () => {
  const gate = new AvatarScrollGate()
  assert.equal(gate.onScroll(0, 0), true)
  assert.equal(gate.onScroll(120, 1500), true)
  assert.equal(gate.isFrozen(1500 + AVATAR_SCROLL_SILENCE_FALLBACK_MS - 1), true)
  assert.equal(gate.isFrozen(1500 + AVATAR_SCROLL_SILENCE_FALLBACK_MS), false)
})

test("scrollend ends the active scroll and applies only a short grace period", () => {
  const gate = new AvatarScrollGate()
  gate.onScroll(0, 0)
  gate.onScroll(80, 300)
  gate.onScrollEnd(900)
  assert.equal(gate.isFrozen(900 + AVATAR_SCROLL_END_GRACE_MS - 1), true)
  assert.equal(gate.isFrozen(900 + AVATAR_SCROLL_END_GRACE_MS), false)
})

test("slow repeated scrolling resets the silence deadline", () => {
  const gate = new AvatarScrollGate()
  gate.onScroll(0, 0)
  assert.equal(gate.isFrozen(2200), true)
  gate.onScroll(20, 2200)
  assert.equal(gate.isFrozen(2200 + AVATAR_SCROLL_SILENCE_FALLBACK_MS - 1), true)
  assert.equal(gate.isFrozen(2200 + AVATAR_SCROLL_SILENCE_FALLBACK_MS), false)
})

test("a wheel input can freeze before the first scroll sample", () => {
  const gate = new AvatarScrollGate()
  gate.hold(1000)
  assert.equal(gate.isFrozen(1000), true)
  assert.equal(AVATAR_SCROLL_RESUME_DELAY_MS, 280)
  assert.equal(gate.isFrozen(1000 + AVATAR_SCROLL_RESUME_DELAY_MS - 1), true)
  assert.equal(gate.isFrozen(1000 + AVATAR_SCROLL_RESUME_DELAY_MS), false)
})

test("the settled grace window exposes its remaining retry delay", () => {
  const gate = new AvatarScrollGate()
  gate.onScrollEnd(400)
  assert.equal(gate.holdRemaining(400), AVATAR_SCROLL_END_GRACE_MS)
  assert.equal(gate.holdRemaining(549), 1)
  assert.equal(gate.isFrozen(549), true)
  assert.equal(gate.holdRemaining(550), 0)
  assert.equal(gate.isFrozen(550), false)
})
