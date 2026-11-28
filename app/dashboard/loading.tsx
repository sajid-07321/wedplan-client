// Dashboard-shaped skeleton shown inside the portal shell while the page
// resolves the visitor's role and data. Colours are maroon-tinted so the
// skeleton is visible on both the dark customer portal and the light vendor
// portal.
export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true">
      <div className="space-y-3 border-b border-[#8e2333]/15 pb-6">
        <div className="h-9 w-72 max-w-full rounded-lg bg-[#8e2333]/15" />
        <div className="h-4 w-96 max-w-full rounded bg-[#8e2333]/10" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <div
            key={card}
            className="h-28 rounded-xl border border-[#8e2333]/15 bg-[#8e2333]/10"
          />
        ))}
      </div>

      <div className="h-56 rounded-2xl border border-[#8e2333]/15 bg-[#8e2333]/10" />
    </div>
  )
}
