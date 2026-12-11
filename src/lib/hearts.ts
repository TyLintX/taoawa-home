import { createServerFn } from "@tanstack/react-start"

export const readHearts = createServerFn({ method: "GET" }).handler(async () => {
  const { getSql } = await import("@/lib/db")
  const sql = await getSql()
  const rows = await sql<{ total: number }>`select total from hearts where id = 1`
  return { total: Number(rows[0]?.total ?? 0) }
})

function amountOf(input: unknown) {
  const raw = input && typeof input === "object" ? (input as { amount?: unknown }).amount : undefined
  const amount = Math.round(Number(raw))
  if (!Number.isFinite(amount) || amount < 1 || amount > 128) {
    throw new Error("星星要在 1 到 128 之间")
  }
  return { amount }
}

export const giveHearts = createServerFn({ method: "POST" })
  .validator(amountOf)
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db")
    const sql = await getSql()
    const updated = await sql<{ total: number }>`
      update hearts set total = total + ${data.amount} where id = 1 returning total
    `
    if (updated[0]) return { total: Number(updated[0].total) }
    const inserted = await sql<{ total: number }>`
      insert into hearts (id, total) values (1, ${data.amount}) returning total
    `
    return { total: Number(inserted[0]?.total ?? data.amount) }
  })
