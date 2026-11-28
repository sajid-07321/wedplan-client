"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/**
 * The dashboard layout may have rendered before this page activated Premium.
 * Refreshing once after mount re-reads the plan so the sidebar badge and the
 * next navigation show the new state.
 */
export function PlanSync() {
  const router = useRouter()

  useEffect(() => {
    router.refresh()
  }, [router])

  return null
}
