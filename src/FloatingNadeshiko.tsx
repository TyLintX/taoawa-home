import React, { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { BotAvatar, type BotAvatarElement } from "@bot-avatar/react"
import { askPageSearch, getVisiblePageContext } from "@/lib/avatar-page-search"
import { AvatarScrollGate, AVATAR_SCROLL_RESUME_DELAY_MS } from "@/lib/avatar-scroll-gate"
import "./floating-nadeshiko.css"

type Corner = "br" | "bl" | "tr" | "tl"
type Point = { left: number; top: number }
type Action = { id: string; label: string; run: () => void }
type Viewport = { left: number; top: number; width: number; height: number }
const actions = ["nod", "shake", "happy", "blink", "angry"] as const
const controls = 'button,a[href],input,select,textarea,[role="button"],[role="slider"],[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],[role="menuitem"],[contenteditable="true"],summary,video[controls],audio[controls],canvas[tabindex],iframe'

export default function FloatingNadeshiko() {
  const host = useRef<HTMLDivElement>(null)
  const avatar = useRef<BotAvatarElement>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const pointerId = useRef<number | null>(null)
  const pressTimer = useRef<number | undefined>(undefined)
  const abort = useRef<AbortController | undefined>(undefined)
  const recommendationGeneration = useRef(0)
  const [corner, setCorner] = useState<Corner>("br")
  const [viewport, setViewport] = useState<Viewport>({ left: 0, top: 0, width: 0, height: 0 })
  const [covered, setCovered] = useState(false)
  const [overControl, setOverControl] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuIndex, setMenuIndex] = useState(0)
  const [recommendations, setRecommendations] = useState<Action[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [position, setPosition] = useState<Point>({ left: 0, top: 0 })
  const scrollGate = useRef(new AvatarScrollGate())

  const scan = useCallback(() => {
    if (scrollGate.current.isFrozen(performance.now())) return
    const vv = window.visualViewport
    const v = { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0, width: vv?.width ?? document.documentElement.clientWidth, height: vv?.height ?? document.documentElement.clientHeight }
    setViewport(v)
    const w = v.width <= 520 ? 86 : 118, h = v.width <= 520 ? 104 : 142, pad = 14
    const candidates: { corner: Corner; left: number; top: number }[] = [
      { corner: "br", left: v.left + v.width - w - pad, top: v.top + v.height - h - pad },
      { corner: "bl", left: v.left + pad, top: v.top + v.height - h - pad },
      { corner: "tr", left: v.left + v.width - w - pad, top: v.top + pad },
      { corner: "tl", left: v.left + pad, top: v.top + pad },
    ]
    const nodes = [...document.querySelectorAll<HTMLElement>(controls)].filter(el => {
      if (host.current?.contains(el)) return false
      const r = el.getBoundingClientRect(), s = getComputedStyle(el)
      return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > .03 && r.bottom > v.top && r.right > v.left && r.top < v.top + v.height && r.left < v.left + v.width
    })
    const maxLeft = v.left + v.width - w - pad, maxTop = v.top + v.height - h - pad
    for (const el of nodes) {
      const b = el.getBoundingClientRect()
      const nearby = [
        { left: b.left - w - pad, top: b.top }, { left: b.right + pad, top: b.top },
        { left: b.left, top: b.top - h - pad }, { left: b.left, top: b.bottom + pad },
      ]
      for (const p of nearby) candidates.push({ corner: p.left < v.left + v.width / 2 ? "bl" : "br", left: Math.max(v.left + pad, Math.min(maxLeft, p.left)), top: Math.max(v.top + pad, Math.min(maxTop, p.top)) })
    }
    const unique = [...new Map(candidates.map(c => [`${Math.round(c.left)}:${Math.round(c.top)}`, c])).values()]
    const rank = unique.map(c => {
      const r = { left: c.left, top: c.top, right: c.left + w, bottom: c.top + h }
      let score = 0, content = false
      for (const el of nodes) { const b = el.getBoundingClientRect(); const area = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)); if (area) { score += area * 100; content = true } }
      for (const el of document.querySelectorAll<HTMLElement>("main, [class*='scroll'], [style*='overflow']")) { const b = el.getBoundingClientRect(); if (b.width > w && b.height > h && b.bottom > v.top && b.top < v.top + v.height) { const area = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)); if (area > 3000) { score += area * .12; content = true } } }
      const p = pointer.current
      if (p.x > r.left - 40 && p.x < r.right + 40 && p.y > r.top - 40 && p.y < r.bottom + 40) score += 90000
      return { ...c, score, content }
    }).sort((a, b) => a.score - b.score)
    const best = rank[0]
    setCorner(best.corner); setPosition({ left: best.left, top: best.top }); setCovered(best.content || best.score > 70000)
    const r = { left: best.left, top: best.top, right: best.left + w, bottom: best.top + h }
    setOverControl(nodes.some(el => { const b = el.getBoundingClientRect(); return Math.min(r.right, b.right) > Math.max(r.left, b.left) && Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top) }))
  }, [])

  const buildActions = useCallback(() => {
    const picks: Action[] = []
    const headings = [...document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main article h4")].filter(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 72 && r.top < innerHeight - 24 })
    const current = headings.find(el => el.getBoundingClientRect().top >= 90) ?? headings.at(-1)
    if (current) picks.push({ id: "section", label: `跳到：${current.innerText.trim().slice(0, 18)}`, run: () => current.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }) })
    const search = document.querySelector<HTMLInputElement>("[data-glass-host] input[aria-label='搜索作品集']")
    if (search) picks.push({ id: "search", label: "搜索作品集", run: () => { search.focus(); search.click() } })
    if (window.scrollY > 300 && innerHeight + scrollY >= document.documentElement.scrollHeight - 180) picks.push({ id: "top", label: "回到顶部", run: () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }) })
    picks.push({ id: "ai-search", label: "✦ AI 搜索本页", run: () => { setMenuOpen(false); setQuestion(""); setAnswer(""); setError(""); setDialogOpen(true) } })
    return picks.slice(0, 5)
  }, [reduced])

  const openMenu = useCallback(() => { const items = buildActions(); if (!items.length) return; recommendationGeneration.current++; setRecommendations(items); setMenuIndex(0); setMenuOpen(true) }, [buildActions])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const run = useCallback((index: number) => { const item = recommendations[index]; closeMenu(); item?.run() }, [closeMenu, recommendations])

  useEffect(() => {
    setMounted(true)
    const motion = matchMedia("(prefers-reduced-motion: reduce)")
    setReduced(motion.matches)
    const onMotion = (e: MediaQueryListEvent) => setReduced(e.matches)
    motion.addEventListener?.("change", onMotion)
    scan()
    let resumeTimer = 0
    let prefetchTimer = 0
    const schedule = (delay = 180) => { window.clearTimeout(prefetchTimer); if (menuOpen) return; prefetchTimer = window.setTimeout(() => { buildActions(); recommendationGeneration.current++ }, delay) }
    const resize = () => { scan(); schedule() }
    const scroll = () => {
      if (scrollGate.current.onScroll(window.scrollY, performance.now())) {
        window.clearTimeout(resumeTimer)
        resumeTimer = window.setTimeout(() => scan(), AVATAR_SCROLL_RESUME_DELAY_MS + 20)
        return
      }
      scan(); schedule(350)
    }
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 40 && Math.abs(event.deltaX) < 40) return
      scrollGate.current.hold(performance.now())
      window.clearTimeout(resumeTimer)
      resumeTimer = window.setTimeout(() => { scan(); schedule(0) }, AVATAR_SCROLL_RESUME_DELAY_MS + 20)
    }
    const scrollSettled = () => {
      window.clearTimeout(resumeTimer)
      resumeTimer = window.setTimeout(() => { scan(); schedule(0) }, AVATAR_SCROLL_RESUME_DELAY_MS + 20)
    }
    const pointerMove = (e: PointerEvent) => { pointer.current = { x: e.clientX, y: e.clientY } }
    const interval = window.setInterval(() => { scan(); schedule(0) }, 2200)
    const observer = new ResizeObserver(scan); observer.observe(document.documentElement)
    window.addEventListener("resize", resize, { passive: true }); window.addEventListener("scroll", scroll, { passive: true, capture: true }); window.addEventListener("wheel", wheel, { passive: true }); window.addEventListener("scrollend", scrollSettled, { passive: true }); window.addEventListener("pointermove", pointerMove, { passive: true })
    window.visualViewport?.addEventListener("resize", scan, { passive: true }); window.visualViewport?.addEventListener("scroll", scan, { passive: true })
    const visible = () => { if (document.visibilityState === "visible") schedule(0) }; document.addEventListener("visibilitychange", visible)
    return () => { window.clearInterval(interval); window.clearTimeout(prefetchTimer); window.clearTimeout(resumeTimer); observer.disconnect(); motion.removeEventListener?.("change", onMotion); window.removeEventListener("resize", resize); window.removeEventListener("scroll", scroll, true); window.removeEventListener("wheel", wheel); window.removeEventListener("scrollend", scrollSettled); window.removeEventListener("pointermove", pointerMove); window.visualViewport?.removeEventListener("resize", scan); window.visualViewport?.removeEventListener("scroll", scan); document.removeEventListener("visibilitychange", visible); window.clearTimeout(pressTimer.current); abort.current?.abort() }
  }, [buildActions, menuOpen, scan])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) { e.preventDefault(); closeMenu(); return }
      if (!menuOpen && (e.key === "Enter" || e.key === " ") && document.activeElement === host.current?.querySelector(".avatar-hit")) { e.preventDefault(); openMenu(); return }
      if (!menuOpen) return
      if (["ArrowRight", "ArrowDown"].includes(e.key)) { e.preventDefault(); setMenuIndex(i => (i + 1) % recommendations.length) }
      if (["ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); setMenuIndex(i => (i + recommendations.length - 1) % recommendations.length) }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(menuIndex) }
    }
    document.addEventListener("keydown", key)
    return () => document.removeEventListener("keydown", key)
  }, [closeMenu, menuIndex, menuOpen, openMenu, recommendations.length, run])

  useEffect(() => { if (!dialogOpen) abort.current?.abort() }, [dialogOpen])

  const pointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return
    pointerId.current = e.pointerId
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* unavailable */ }
    window.clearTimeout(pressTimer.current)
    pressTimer.current = window.setTimeout(() => openMenu(), 480)
  }
  const pointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerId.current !== e.pointerId) return
    window.clearTimeout(pressTimer.current)
    if (menuOpen) {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-recommendation-index]")
      if (target) run(Number(target.dataset.recommendationIndex)); else closeMenu()
    }
    pointerId.current = null
  }
  const cancelPress = () => { window.clearTimeout(pressTimer.current); pointerId.current = null; closeMenu() }
  const clickAvatar = () => { if (reduced) return; avatar.current?.play(actions[Math.floor(Math.random() * actions.length)]) }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const q = question.trim().slice(0, 400); if (!q || busy) return
    setBusy(true); setError(""); setAnswer(""); const controller = new AbortController(); abort.current = controller
    try { const result = await askPageSearch(q, (document.querySelector("main h1")?.textContent ?? document.title).trim().slice(0, 120), getVisiblePageContext(document.querySelector<HTMLElement>("main") ?? document.body)); if (!controller.signal.aborted) setAnswer(result) }
    catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? `搜索失败：${err.message}` : "搜索失败：未知错误") }
    finally { if (!controller.signal.aborted) setBusy(false); abort.current = undefined }
  }

  const width = viewport.width <= 520 ? 86 : 118, height = viewport.width <= 520 ? 104 : 142
  const pos = { left: `${position.left}px`, top: `${position.top}px` }
  if (!mounted) return null
  return <div ref={host} data-floating-avatar data-floating-nadeshiko className={`floating-nadeshiko${covered ? " covered" : ""}${overControl ? " over-control" : ""}${menuOpen ? " menu-open" : ""}${corner.endsWith("l") ? " menu-left" : ""}`} style={{ ...pos, width, height }} aria-label="Nadeshiko floating avatar">
    {menuOpen && <div className="recommendations" role="group" aria-label="推荐快捷操作">{recommendations.map((item, index) => <button key={item.id} type="button" className={`recommendation${menuIndex === index ? " active" : ""}${item.id === "ai-search" ? " ai-search-entry" : ""}`} data-recommendation-index={index} aria-pressed={menuIndex === index} onPointerEnter={() => setMenuIndex(index)} onClick={e => { e.stopPropagation(); run(index) }}>{item.label}</button>)}</div>}
    <button className="avatar-hit" type="button" aria-label="Nadeshiko：点击互动，长按并拖动选择快捷操作" aria-expanded={menuOpen} aria-haspopup="true" onPointerDown={pointerDown} onPointerMove={e => { if (pointerId.current !== e.pointerId || !menuOpen) return; const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-recommendation-index]"); if (target) setMenuIndex(Number(target.dataset.recommendationIndex)) }} onPointerUp={pointerUp} onPointerCancel={cancelPress} onLostPointerCapture={cancelPress} onClick={clickAvatar} onContextMenu={e => { e.preventDefault(); openMenu() }}>
      <BotAvatar ref={avatar} pack="/avatar/nadeshiko.json" track="page" fallback="/avatar/nadeshiko-flat.webp" aria-hidden="true" />
    </button>
    {dialogOpen && createPortal(<div className="ai-backdrop" onClick={e => { if (e.target === e.currentTarget) setDialogOpen(false) }}><section className="ai-dialog" role="dialog" aria-modal="true" aria-label="AI 搜索本页"><button className="ai-close" type="button" aria-label="关闭" onClick={() => setDialogOpen(false)}>×</button><h2>AI 搜索本页</h2><p>提交后，本页当前可见文字（最多 10,000 字符）和你的问题将发送给 DeepSeek 以生成回答。表单内容不会发送。</p><form onSubmit={submit}><label className="sr-only" htmlFor="avatar-ai-question">你的问题</label><textarea id="avatar-ai-question" value={question} onChange={e => setQuestion(e.target.value.slice(0, 400))} rows={3} maxLength={400} required placeholder="输入关于本页的问题…"/><button className="ai-submit" type="submit" disabled={busy}>{busy ? "搜索中…" : "发送并搜索"}</button></form>{error && <p className="ai-error" role="alert">{error}</p>}{answer && <pre className="ai-answer" aria-live="polite">{answer}</pre>}</section></div>, document.body)}
    <span className="sr-only" aria-live="polite">{menuOpen ? `快捷操作菜单已打开，共 ${recommendations.length} 项。方向键选择，回车执行，Esc 关闭。` : ""}</span>
  </div>
}
