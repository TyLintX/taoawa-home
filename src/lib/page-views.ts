import { createServerFn } from "@tanstack/react-start"

export type PageViewCounts = {
  today: number
  total: number
}

function shanghaiDate(now: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

export const recordPageView = createServerFn({ method: "POST" }).handler(
  async (): Promise<PageViewCounts> => {
    const { getSql } = await import("@/lib/db")
    const sql = await getSql()
    const rows = await sql.query<PageViewCounts>(
      `
        WITH total_update AS (
          INSERT INTO page_view_total (id, total)
          VALUES (1, 1)
          ON CONFLICT (id)
          DO UPDATE SET total = page_view_total.total + 1
          RETURNING total
        ), daily_update AS (
          INSERT INTO page_view_daily (view_date, views)
          VALUES ($1::date, 1)
          ON CONFLICT (view_date)
          DO UPDATE SET views = page_view_daily.views + 1
          RETURNING views
        )
        SELECT total_update.total AS total,
               daily_update.views AS today
        FROM total_update CROSS JOIN daily_update
      `,
      [shanghaiDate(new Date())],
    )

    const result = rows[0]
    if (!result) throw new Error("Page view counter update returned no rows")
    return { today: Number(result.today), total: Number(result.total) }
  },
)
