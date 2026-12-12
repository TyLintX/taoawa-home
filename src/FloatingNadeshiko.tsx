import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal, flushSync } from "react-dom"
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
  const menu = useRef<HTMLDivElement>(null)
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
  const [menuBelow, setMenuBelow] = useState(false)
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
  const positionLocked = useRef(false)
  const touchGestureActive = useRef(false)
  const visualPositionFrozen = useRef(false)

  const commitPosition = useCallback((next: Point) => {
    if (visualPositionFrozen.current || positionLocked.current || touchGestureActive.current || scrollGate.current.isFrozen(performance.now())) return false
    setPosition(next)
    return true
  }, [])

  const scan = useCallback(() => {
    if (positionLocked.current || touchGestureActive.current || visualPositionFrozen.current || scrollGate.current.isFrozen(performance.now())) return
    const vv = window.visualViewport
    const v = { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0, width: vv && vv.width > 0 ? vv.width : document.documentElement.clientWidth || window.innerWidth, height: vv && vv.height > 0 ? vv.height : document.documentElement.clientHeight || window.innerHeight }
    setViewport(v)
    const w = v.width <= 520 ? 86 : 118, h = v.width <= 520 ? 104 : 142, pad = 14
    const rightEdge = Math.min(v.left + v.width, window.innerWidth)
    const left = Math.max(pad, rightEdge - w - pad)
    const viewportMaxTop = Math.max(pad, Math.min(v.top + v.height - h - pad, window.innerHeight - h - pad))
    const minTop = Math.max(pad, Math.min(v.top + pad, viewportMaxTop)), maxTop = viewportMaxTop
    const nodes = [...document.querySelectorAll<HTMLElement>(controls)].filter(el => {
      if (host.current?.contains(el)) return false
      const r = el.getBoundingClientRect(), s = getComputedStyle(el)
      return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > .03 && r.bottom > v.top && r.right > v.left && r.top < v.top + v.height && r.left < v.left + v.width
    })
    const controlRects = nodes.map(el => el.getBoundingClientRect())
    const textRects: { left: number; top: number; right: number; bottom: number }[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode as Text, parent = text.parentElement
      if (!parent || host.current?.contains(parent) || parent.closest('script,style,noscript,template,[hidden],[inert],[aria-hidden="true"],[data-floating-avatar]')) continue
      let visible = true
      for (let el: HTMLElement | null = parent; el && el !== document.body; el = el.parentElement) {
        const style = getComputedStyle(el)
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < .08 || Number.parseFloat(style.fontSize) < 8) { visible = false; break }
      }
      if (!visible || !text.textContent?.trim()) continue
      const range = document.createRange(); range.selectNodeContents(text)
      for (const rect of Array.from(range.getClientRects())) if (rect.width > 1 && rect.height > 5 && rect.bottom > v.top && rect.top < v.top + v.height && rect.right > v.left && rect.left < v.left + v.width) textRects.push(rect)
    }
    const tops = new Set<number>(), addTop = (value: number) => tops.add(Math.round(Math.max(minTop, Math.min(maxTop, value))))
    const step = Math.max(24, Math.floor(h / 4))
    for (let y = minTop; y <= maxTop; y += step) addTop(y)
    addTop(maxTop)
    const current = host.current?.getBoundingClientRect(), currentTop = current?.top ?? maxTop
    addTop(currentTop)
    for (const b of controlRects) { addTop(b.top - h - pad); addTop(b.bottom + pad) }
    for (const r of textRects) { addTop(r.top - h - pad); addTop(r.bottom + pad) }
    const area = (a: { left: number; top: number; right: number; bottom: number }, b: { left: number; top: number; right: number; bottom: number }) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    const p = pointer.current
    const rank = [...tops].map(top => {
      const r = { left, top, right: left + w, bottom: top + h }
      const textArea = textRects.reduce((sum, rect) => sum + area(r, rect), 0)
      const controlArea = controlRects.reduce((sum, rect) => sum + area(r, rect), 0)
      const pointerPenalty = p.x > r.left - 40 && p.x < r.right + 40 && p.y > r.top - 40 && p.y < r.bottom + 40 ? 1 : 0
      return { top, textArea, controlArea, pointerPenalty }
    }).sort((a, b) => a.controlArea - b.controlArea || a.textArea - b.textArea || a.pointerPenalty - b.pointerPenalty || Math.abs(a.top - currentTop) - Math.abs(b.top - currentTop) || b.top - a.top)
    const best = rank[0], top = best?.top ?? maxTop
    setCorner(top < v.top + v.height / 2 ? "tr" : "br"); commitPosition({ left, top }); setCovered((best?.textArea ?? 0) > 1)
    setOverControl((best?.controlArea ?? 0) > 1)
  }, [commitPosition])

  const freezeVisualPosition = useCallback(() => {
    const node = host.current
    if (!node || visualPositionFrozen.current) return
    const rect = node.getBoundingClientRect()
    if (rect.right <= 0 || rect.left >= window.innerWidth || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.left < window.innerWidth / 2) return
    node.style.setProperty("transition", "none", "important")
    let committed = false
    flushSync(() => { committed = commitPosition({ left: rect.left, top: rect.top }) })
    if (!committed) { node.style.removeProperty("transition"); return }
    visualPositionFrozen.current = true
  }, [commitPosition])
  const releaseVisualPosition = useCallback(() => {
    const node = host.current
    if (positionLocked.current || touchGestureActive.current || scrollGate.current.isFrozen(performance.now())) return
    if (!node) { requestAnimationFrame(() => scan()); return }
    if (!visualPositionFrozen.current) { requestAnimationFrame(() => scan()); return }
    requestAnimationFrame(() => {
      if (positionLocked.current || touchGestureActive.current || scrollGate.current.isFrozen(performance.now())) return
      node.style.removeProperty("transition")
      void node.getBoundingClientRect()
      visualPositionFrozen.current = false
      requestAnimationFrame(() => scan())
    })
  }, [scan])

  const buildActions = useCallback(() => {
    const picks: Action[] = []
    const headings = [...document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main article h4")].filter(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 72 && r.top < innerHeight - 24 })
    const current = headings.find(el => el.getBoundingClientRect().top >= 90) ?? headings.at(-1)
    if (current) picks.push({ id: "section", label: `跳到：${current.innerText.trim().slice(0, 18)}`, run: () => current.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }) })
    const search = document.querySelector<HTMLInputElement>("[data-glass-host] input[aria-label='搜索作品集']")
    if (search) picks.push({ id: "search", label: "搜索作品集", run: () => { search.focus(); search.click() } })
    if (window.scrollY > 300 && innerHeight + scrollY >= document.documentElement.scrollHeight - 180) picks.push({ id: "top", label: "回到顶部", run: () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }) })
    picks.push({ id: "ai-search", label: "AI 搜索本页", run: () => { setMenuOpen(false); setQuestion(""); setAnswer(""); setError(""); setDialogOpen(true) } })
    return picks.slice(0, 5)
  }, [reduced])

  const openMenu = useCallback(() => { const items = buildActions(); if (!items.length) return; freezeVisualPosition(); positionLocked.current = true; recommendationGeneration.current++; setRecommendations(items); setMenuIndex(0); setMenuOpen(true) }, [buildActions, freezeVisualPosition])
  const closeMenu = useCallback(() => { positionLocked.current = false; setMenuOpen(false); releaseVisualPosition() }, [releaseVisualPosition])
  const run = useCallback((index: number) => { const item = recommendations[index]; closeMenu(); item?.run() }, [closeMenu, recommendations])

  useLayoutEffect(() => {
    if (!menuOpen || !host.current || !menu.current) return
    const vv = window.visualViewport
    const viewportTop = vv?.offsetTop ?? 0
    const viewportHeight = vv && vv.height > 0 ? vv.height : document.documentElement.clientHeight || window.innerHeight
    const root = host.current.getBoundingClientRect()
    const menuHeight = menu.current.getBoundingClientRect().height
    const above = Math.max(0, root.top - viewportTop - 12)
    const below = Math.max(0, viewportTop + viewportHeight - root.bottom - 12)
    setMenuBelow(menuHeight > above && below > above)
  }, [menuOpen, recommendations.length, position.top, viewport.height, viewport.top])

  useEffect(() => {
    setMounted(true)
    const motion = matchMedia("(prefers-reduced-motion: reduce)")
    setReduced(motion.matches)
    const onMotion = (e: MediaQueryListEvent) => setReduced(e.matches)
    motion.addEventListener?.("change", onMotion)
    scan()
    let resumeTimer = 0
    let prefetchTimer = 0
    const activeTouchPointers = new Set<number>()
    let activeTouches = 0
    const scheduleResume = (delay = AVATAR_SCROLL_RESUME_DELAY_MS + 20) => {
      window.clearTimeout(resumeTimer)
      resumeTimer = window.setTimeout(() => {
        resumeTimer = 0
        if (touchGestureActive.current || positionLocked.current || menuOpen) return
        const now = performance.now()
        if (scrollGate.current.isScrollActive(now)) {
          scheduleResume(scrollGate.current.silenceRemaining(now) + 20)
          return
        }
        if (scrollGate.current.isFrozen(now)) {
          scheduleResume(scrollGate.current.holdRemaining(now) + 20)
          return
        }
        releaseVisualPosition()
        schedule(0)
      }, delay)
    }
    const beginTouchGesture = () => {
      freezeVisualPosition()
      touchGestureActive.current = true
      scrollGate.current.hold(performance.now())
      window.clearTimeout(resumeTimer)
    }
    const endTouchGestureIfIdle = () => {
      if (activeTouchPointers.size || activeTouches) return
      touchGestureActive.current = false
      const now = performance.now()
      scrollGate.current.hold(now)
      scheduleResume(scrollGate.current.isScrollActive(now) ? 2520 : AVATAR_SCROLL_RESUME_DELAY_MS + 20)
    }
    const pointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return
      activeTouchPointers.add(event.pointerId)
      beginTouchGesture()
    }
    const pointerEnd = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return
      activeTouchPointers.delete(event.pointerId)
      endTouchGestureIfIdle()
    }
    const touchStart = (event: TouchEvent) => { activeTouches = event.touches.length; beginTouchGesture() }
    const touchEnd = (event: TouchEvent) => { activeTouches = event.touches.length; endTouchGestureIfIdle() }
    const schedule = (delay = 180) => { window.clearTimeout(prefetchTimer); if (menuOpen) return; prefetchTimer = window.setTimeout(() => { buildActions(); recommendationGeneration.current++ }, delay) }
    const resize = () => { freezeVisualPosition(); scrollGate.current.hold(performance.now()); scheduleResume() }
    const scroll = () => {
      freezeVisualPosition()
      if (scrollGate.current.onScroll(window.scrollY, performance.now())) {
        scheduleResume(2520)
        return
      }
      scan(); schedule(350)
    }
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 40 && Math.abs(event.deltaX) < 40) return
      freezeVisualPosition()
      scrollGate.current.hold(performance.now())
      scheduleResume()
    }
    const scrollSettled = () => {
      freezeVisualPosition()
      scrollGate.current.onScrollEnd(performance.now())
      scheduleResume()
    }
    const pointerMove = (e: PointerEvent) => { pointer.current = { x: e.clientX, y: e.clientY } }
    const interval = window.setInterval(() => { if (import.meta.env.DEV || window.location.hostname === "127.0.0.1") window.dispatchEvent(new Event("cue-avatar-regression:timer-scan")); scan(); schedule(0) }, 1000)
    const observer = new ResizeObserver(resize); observer.observe(document.documentElement)
    window.addEventListener("resize", resize, { passive: true }); window.addEventListener("scroll", scroll, { passive: true, capture: true }); window.addEventListener("wheel", wheel, { passive: true }); window.addEventListener("scrollend", scrollSettled, { passive: true }); window.addEventListener("pointermove", pointerMove, { passive: true }); window.addEventListener("pointerdown", pointerDown, { passive: true, capture: true }); window.addEventListener("pointerup", pointerEnd, { passive: true, capture: true }); window.addEventListener("pointercancel", pointerEnd, { passive: true, capture: true }); window.addEventListener("touchstart", touchStart, { passive: true, capture: true }); window.addEventListener("touchend", touchEnd, { passive: true, capture: true }); window.addEventListener("touchcancel", touchEnd, { passive: true, capture: true })
    window.visualViewport?.addEventListener("resize", resize, { passive: true }); window.visualViewport?.addEventListener("scroll", scroll, { passive: true })
    const visible = () => { if (document.visibilityState === "visible") schedule(0) }; document.addEventListener("visibilitychange", visible)
    return () => { window.clearInterval(interval); window.clearTimeout(prefetchTimer); window.clearTimeout(resumeTimer); observer.disconnect(); motion.removeEventListener?.("change", onMotion); window.removeEventListener("resize", resize); window.removeEventListener("scroll", scroll, true); window.removeEventListener("wheel", wheel); window.removeEventListener("scrollend", scrollSettled); window.removeEventListener("pointermove", pointerMove); window.removeEventListener("pointerdown", pointerDown, true); window.removeEventListener("pointerup", pointerEnd, true); window.removeEventListener("pointercancel", pointerEnd, true); window.removeEventListener("touchstart", touchStart, true); window.removeEventListener("touchend", touchEnd, true); window.removeEventListener("touchcancel", touchEnd, true); window.visualViewport?.removeEventListener("resize", resize); window.visualViewport?.removeEventListener("scroll", scroll); document.removeEventListener("visibilitychange", visible); window.clearTimeout(pressTimer.current); abort.current?.abort() }
  }, [buildActions, freezeVisualPosition, menuOpen, releaseVisualPosition, scan])

  useEffect(() => {
    if (!import.meta.env.DEV && window.location.hostname !== "127.0.0.1") return
    const manualScan = () => scan()
    const commitProbe = (event: Event) => {
      const attempts = (event as CustomEvent<{ attempts?: { left: number; top: number; accepted?: boolean }[] }>).detail?.attempts
      if (!Array.isArray(attempts)) return
      for (const attempt of attempts) attempt.accepted = commitPosition({ left: attempt.left, top: attempt.top })
    }
    window.addEventListener("cue-avatar-regression:manual-scan", manualScan)
    window.addEventListener("cue-avatar-regression:commit-probe", commitProbe)
    return () => { window.removeEventListener("cue-avatar-regression:manual-scan", manualScan); window.removeEventListener("cue-avatar-regression:commit-probe", commitProbe) }
  }, [commitPosition, scan])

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

  useEffect(() => { if (!dialogOpen) { abort.current?.abort(); return }; const sync = () => { const vv = window.visualViewport; document.documentElement.style.setProperty("--avatar-search-vv-top", `${vv?.offsetTop ?? 0}px`); document.documentElement.style.setProperty("--avatar-search-vv-height", `${vv?.height && vv.height > 0 ? vv.height : document.documentElement.clientHeight || window.innerHeight}px`) }; sync(); window.visualViewport?.addEventListener("resize", sync); window.visualViewport?.addEventListener("scroll", sync); window.addEventListener("resize", sync); return () => { window.visualViewport?.removeEventListener("resize", sync); window.visualViewport?.removeEventListener("scroll", sync); window.removeEventListener("resize", sync) } }, [dialogOpen])

  const pointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return
    freezeVisualPosition()
    positionLocked.current = true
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
    if (!menuOpen) { positionLocked.current = false; releaseVisualPosition() }
  }
  const cancelPress = () => { window.clearTimeout(pressTimer.current); pointerId.current = null; positionLocked.current = false; closeMenu() }
  const clickAvatar = () => { if (reduced) return; avatar.current?.play(actions[Math.floor(Math.random() * actions.length)]) }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const q = question.trim().slice(0, 400); if (!q || busy) return
    setBusy(true); setError(""); setAnswer(""); const controller = new AbortController(); abort.current = controller
    try { const result = await askPageSearch(q, (document.querySelector("main h1")?.textContent ?? document.title).trim().slice(0, 120), getVisiblePageContext(document.querySelector<HTMLElement>("main") ?? document.body)); if (!controller.signal.aborted) setAnswer(result) }
    catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? `搜索失败：${err.message}` : "搜索失败：未知错误") }
    finally { if (!controller.signal.aborted) setBusy(false); abort.current = undefined }
  }

  const width = viewport.width <= 520 ? 86 : 118, height = viewport.width <= 520 ? 104 : 142
  const pos = { left: 0, top: 0, transform: `translate3d(${position.left}px, ${position.top}px, 0)` }
  if (!mounted) return null
  return createPortal(<div ref={host} data-floating-avatar data-floating-nadeshiko className={`floating-nadeshiko${covered ? " covered" : ""}${overControl ? " over-control" : ""}${menuOpen ? " menu-open" : ""}${menuBelow ? " menu-below" : ""}${corner.endsWith("l") ? " menu-left" : ""}`} style={{ ...pos, width, height }} aria-label="Nadeshiko floating avatar">
    {menuOpen && <div ref={menu} className="recommendations" role="group" aria-label="推荐快捷操作">{recommendations.map((item, index) => <button key={item.id} type="button" className={`recommendation${menuIndex === index ? " active" : ""}${item.id === "ai-search" ? " ai-search-entry" : ""}`} data-recommendation-index={index} aria-pressed={menuIndex === index} onPointerEnter={() => setMenuIndex(index)} onClick={e => { e.stopPropagation(); run(index) }}><svg className="recommendation-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{item.id === "section" ? <><path d="M4 5h16M4 12h12M4 19h8"/><path d="m17 16 3 3 3-3"/></> : item.id === "search" ? <><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></> : item.id === "top" ? <><path d="M12 19V5m-6 6 6-6 6 6"/></> : <><path d="M10.5 18a7.5 7.5 0 1 1 5.4-2.3L21 20.8"/><path d="m10 9 1.5-1v8m-2.2 0h4.4"/></>}</svg><span>{item.label}</span></button>)}</div>}
    <button className="avatar-hit" type="button" aria-label="Nadeshiko：点击互动，长按并拖动选择快捷操作" aria-expanded={menuOpen} aria-haspopup="true" onPointerDown={pointerDown} onPointerMove={e => { if (pointerId.current !== e.pointerId || !menuOpen) return; const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-recommendation-index]"); if (target) setMenuIndex(Number(target.dataset.recommendationIndex)) }} onPointerUp={pointerUp} onPointerCancel={cancelPress} onLostPointerCapture={cancelPress} onClick={clickAvatar} onContextMenu={e => { e.preventDefault(); openMenu() }}>
      <BotAvatar ref={avatar} pack="/avatar/nadeshiko.json" track="page" fallback="/avatar/nadeshiko-flat.webp" aria-hidden="true" />
    </button>
    {dialogOpen && createPortal(<div className="ai-backdrop" onClick={e => { if (e.target === e.currentTarget) setDialogOpen(false) }}><section className="ai-dialog" role="dialog" aria-modal="true" aria-label="AI 搜索本页" onClick={e => { if (e.target === e.currentTarget) setDialogOpen(false) }} onKeyDown={e => { if (e.key === "Escape") setDialogOpen(false) }}><button className="ai-close" type="button" aria-label="关闭" onClick={() => setDialogOpen(false)}>×</button>{answer && <pre className="ai-answer" aria-live="polite">{answer}</pre>}{error && <p className="ai-error" role="alert">{error}</p>}<form onSubmit={submit}><label className="sr-only" htmlFor="avatar-ai-question">你的问题</label><input id="avatar-ai-question" value={question} onChange={e => setQuestion(e.target.value.slice(0, 400))} maxLength={400} required placeholder="搜索框"/><button className="ai-submit" type="submit" disabled={busy}>{busy ? "搜索中…" : "发送"}</button></form></section></div>, document.body)}
    <span className="sr-only" aria-live="polite">{menuOpen ? `快捷操作菜单已打开，共 ${recommendations.length} 项。方向键选择，回车执行，Esc 关闭。` : ""}</span>
  </div>, document.body)
}
