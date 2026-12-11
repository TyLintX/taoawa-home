import assert from "node:assert/strict"
import { test } from "node:test"
import { AvatarScrollGate, AVATAR_FAST_SCROLL_PX_PER_MS, AVATAR_SCROLL_RESUME_DELAY_MS } from "./avatar-scroll-gate.ts"

test("fast scroll freezes collision updates and resumes after the final fast pulse settles", () => {
  const gate = new AvatarScrollGate()
  assert.equal(gate.onScroll(0, 0), false)
  assert.equal(gate.onScroll(120, 100), true)
  assert.equal(gate.isFrozen(200), true)
  assert.equal(gate.onScroll(240, 200), true)
  assert.equal(gate.isFrozen(200 + AVATAR_SCROLL_RESUME_DELAY_MS - 1), true)
  assert.equal(gate.isFrozen(200 + AVATAR_SCROLL_RESUME_DELAY_MS), false)
})

test("slow browsing does not trigger the fast-scroll freeze", () => {
  const gate = new AvatarScrollGate()
  assert.equal(gate.onScroll(0, 0), false)
  assert.equal(gate.onScroll(40, 100), false)
  assert.equal(gate.isFrozen(100 + AVATAR_SCROLL_RESUME_DELAY_MS), false)
  assert.equal(AVATAR_FAST_SCROLL_PX_PER_MS, 1)
})

test("stopping after a fast scroll permits one scheduled recovery scan", () => {
  const gate = new AvatarScrollGate()
  gate.onScroll(0, 0)
  gate.onScroll(150, 100)
  const resumeAt = 100 + AVATAR_SCROLL_RESUME_DELAY_MS
  let scans = 0
  if (!gate.isFrozen(resumeAt)) scans++
  assert.equal(scans, 1)
})

test("a substantial wheel input can freeze before the first scroll sample", () => {
  const gate = new AvatarScrollGate()
  gate.hold(1000)
  assert.equal(gate.isFrozen(1000), true)
  assert.equal(gate.isFrozen(1000 + AVATAR_SCROLL_RESUME_DELAY_MS - 1), true)
  assert.equal(gate.isFrozen(1000 + AVATAR_SCROLL_RESUME_DELAY_MS), false)
})
