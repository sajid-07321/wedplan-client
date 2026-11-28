"use client"

import { useState } from "react"
import { Settings } from "lucide-react"
import { cn } from "@/lib/utils"

export function ManageSubscriptionButton({
  className,
}: {
  className?: string
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleClick() {
    if (loading) return
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/subscription/portal", {
        method: "POST",
      })
      const body = (await response.json()) as
        { success: true; url: string } | { success: false; message: string }

      if (!response.ok || !body.success) {
        throw new Error(
          "message" in body ? body.message : "Could not open billing."
        )
      }

      window.location.assign(body.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60",
          className
        )}
      >
        <Settings className="size-4" />
        {loading ? "Opening Billing..." : "Manage Subscription"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-[#b12c2c]">
          {error}
        </p>
      )}
    </div>
  )
}
