import { FinanzasDashboardClient } from "@/modulos/finanzas/reportes/components/finanzas-dashboard-client"

export default function Page() {
  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <FinanzasDashboardClient />
    </div>
  )
}