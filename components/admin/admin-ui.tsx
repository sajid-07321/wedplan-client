import type { ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export const adminCardClass =
  "rounded-xl border border-white/10 bg-white/[0.04] shadow-[0_24px_48px_-32px_rgba(0,0,0,0.9)]"

export const adminInputClass =
  "h-11 w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 text-sm text-[#f7f0e8] outline-none transition-colors placeholder:text-[#806f65] focus:border-[#e9c46a]/50 focus:ring-3 focus:ring-[#e9c46a]/20"

type AdminPageHeaderProps = {
  title: string
  description: string
}

export function AdminPageHeader({ title, description }: AdminPageHeaderProps) {
  return (
    <header className="mb-6 border-b border-white/10 pb-5">
      <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
        {title}
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#9c8a80]">
        {description}
      </p>
    </header>
  )
}

type StatusTone = "success" | "warning" | "danger" | "neutral"

const statusTones: Record<StatusTone, string> = {
  success: "bg-[#2f7d52]/20 text-[#9ce0b7] ring-[#3f8f5f]/35",
  warning: "bg-[#e9c46a]/15 text-[#e9c46a] ring-[#e9c46a]/35",
  danger: "bg-[#b12c2c]/20 text-[#f0bcbc] ring-[#b12c2c]/35",
  neutral: "bg-white/5 text-[#c2b4ab] ring-white/10",
}

export function AdminStatusBadge({
  children,
  tone,
}: {
  children: ReactNode
  tone: StatusTone
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
        statusTones[tone]
      )}
    >
      {children}
    </span>
  )
}

export function AdminPagination({
  page,
  totalPages,
  onPageChange,
  disabled,
}: {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
      <p className="text-xs text-[#9c8a80]">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-[#f7f0e8] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="size-4" />
          Previous
        </button>
        <button
          type="button"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-[#f7f0e8] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function AdminAlert({
  children,
  tone = "danger",
}: {
  children: ReactNode
  tone?: "danger" | "success"
}) {
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "danger"
          ? "border-red-500/20 bg-red-500/10 text-red-300"
          : "border-green-500/20 bg-green-500/10 text-green-300"
      )}
    >
      {children}
    </p>
  )
}
