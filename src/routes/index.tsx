import { createFileRoute } from "@tanstack/react-router"
import { Portfolio } from "@/components/portfolio/app"

export const Route = createFileRoute("/")({
  component: Portfolio,
})
