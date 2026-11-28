"use client"

import { useState } from "react"
import { Crown } from "lucide-react"
import { startcheckout } from "@/lib/actions/subscription"
import { cn } from "@/lib/utils"

type UpgradeButtonProps = {
  label?: string
  className?: string
}

/**
 * Starts the Premium checkout and sends the browser to Stripe Checkout.
 */
export function UpgradeButton({
  label = "Upgrade to Premium",
  className,
}: UpgradeButtonProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleClick() {
    if (loading) return

    setLoading(true)
    setError("")

    try {
      const url = await startcheckout()
      // Full navigation: the destination is a hosted payment page.
      window.location.assign(url)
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
        aria-busy={loading}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f] disabled:cursor-not-allowed disabled:opacity-60",
          className
        )}
      >
        <Crown className="size-4" />
        {loading ? "Redirecting..." : label}
      </button>

      {error && (
        <p role="alert" className="text-xs leading-relaxed text-[#b12c2c]">
          {error}
        </p>
      )}
    </div>
  )
}
