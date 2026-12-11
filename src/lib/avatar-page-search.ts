/** Extract readable page text while excluding controls, hidden content and the floating avatar. */
export function getVisiblePageContext(root: HTMLElement = document.body, limit = 10_000): string {
  const excluded = "script, style, noscript, template, input, textarea, select, option, [contenteditable], [data-floating-avatar], [hidden], [aria-hidden='true']"
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const chunks: string[] = []
  let node: Node | null
  while ((node = walker.nextNode())) {
    const parent = node.parentElement
    if (!parent || parent.closest(excluded)) continue
    let visible = true
    for (let el: HTMLElement | null = parent; el && el !== root.parentElement; el = el.parentElement) {
      const style = getComputedStyle(el)
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0 || el.hidden) { visible = false; break }
      if (el === root) break
    }
    if (!visible) continue
    const text = node.textContent?.replace(/\s+/g, " ").trim()
    if (text) chunks.push(text)
  }
  return chunks.join(" ").slice(0, Math.max(0, limit))
}

export async function askPageSearch(question: string, title: string, context: string, fetcher: typeof fetch = fetch): Promise<string> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 20_000)
  try {
    const response = await fetcher("https://taoawa.me/_avatar/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: title.slice(0, 160), context: context.slice(0, 10_000), question: question.slice(0, 400) }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`搜索请求失败（${response.status}）`)
    const data: unknown = await response.json()
    if (!data || typeof data !== "object") throw new Error("服务器返回格式无效")
    const record = data as { answer?: unknown; result?: unknown }
    const answer = typeof record.answer === "string" ? record.answer : typeof record.result === "string" ? record.result : ""
    if (!answer.trim()) throw new Error("服务器没有返回答案")
    return answer
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("请求超时，请稍后重试")
    throw error
  } finally {
    globalThis.clearTimeout(timeout)
  }
}
