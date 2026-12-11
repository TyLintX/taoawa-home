import assert from "node:assert/strict"
import { test } from "node:test"
import { askPageSearch } from "./avatar-page-search.ts"

test("page search uses the requested endpoint and privacy-limited POST payload only on submit", async () => {
  let request: { url: string; init?: RequestInit } | undefined
  const answer = await askPageSearch("What is here?", "A page", "Visible text", (async (url, init) => {
    request = { url: String(url), init }
    return new Response(JSON.stringify({ answer: "A plain answer" }), { status: 200, headers: { "content-type": "application/json" } })
  }) as typeof fetch)
  assert.equal(answer, "A plain answer")
  assert.equal(request?.url, "https://taoawa.me/_avatar/search")
  assert.equal(request?.init?.method, "POST")
  assert.equal(request?.init?.credentials, "omit")
  assert.equal(request?.init?.referrerPolicy, "no-referrer")
  assert.deepEqual(JSON.parse(String(request?.init?.body)), { title: "A page", context: "Visible text", question: "What is here?" })
})

test("ordinary portfolio search remains separate and AI endpoint errors surface", async () => {
  await assert.rejects(askPageSearch("q", "t", "c", (async () => new Response("{}", { status: 503 })) as typeof fetch), /503/)
})

test("page search caps title, context and question to backend limits", async () => {
  let body = ""
  await askPageSearch("q".repeat(450), "t".repeat(200), "c".repeat(12_000), (async (_url, init) => {
    body = String(init?.body)
    return new Response(JSON.stringify({ answer: "ok" }), { status: 200, headers: { "content-type": "application/json" } })
  }) as typeof fetch)
  const payload = JSON.parse(body) as { title: string; context: string; question: string }
  assert.equal(payload.title.length, 160)
  assert.equal(payload.context.length, 10_000)
  assert.equal(payload.question.length, 400)
})
