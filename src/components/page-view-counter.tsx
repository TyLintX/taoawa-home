import { useEffect, useState } from "react"
import { recordPageView, type PageViewCounts } from "@/lib/page-views"

export function PageViewCounter() {
  const [counts, setCounts] = useState<PageViewCounts | null>(null)

  useEffect(() => {
    let active = true
    void recordPageView()
      .then((result) => {
        if (active) setCounts(result)
      })
      .catch(() => {
        // Keep the unobtrusive placeholders if the first-party counter is unavailable.
      })

    return () => {
      active = false
    }
  }, [])

  const today = counts?.today.toLocaleString("zh-CN") ?? "—"
  const total = counts?.total.toLocaleString("zh-CN") ?? "—"

  return (
    <p aria-live="polite" className="text-[11px] leading-relaxed opacity-75 tabular-nums">
      今日访问 {today} 次 · 全站累计 {total} 次
    </p>
  )
}
