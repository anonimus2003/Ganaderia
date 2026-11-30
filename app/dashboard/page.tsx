"use client"

import * as React from "react"
import { createClient } from "@/lib/client"
import { ChartAreaInteractive } from "@/components/dashboard/chart-area-interactive"
import { DataTableRetiros } from "@/components/dashboard/data-table"
import { SectionCards } from "@/components/dashboard/section-cards"
import { ChartBarLabel } from "@/components/dashboard/chart-bar-label"
import { ChartBarLabelCustom } from "@/components/dashboard/chart-bar-label-custom"
import { ChartPieDonutText } from "@/components/dashboard/chart-pie-donut-text"
import {
  SelectorVacaDashboard,
  type BovinoFiltroItem,
} from "@/components/dashboard/selector-vaca-dashboard" // ajusta la ruta si está en otra carpeta

export default function Page() {
  const supabase = React.useMemo(() => createClient(), [])
  const [bovinoId, setBovinoId] = React.useState<string>("ALL")
  const [bovinos, setBovinos] = React.useState<BovinoFiltroItem[]>([])

  React.useEffect(() => {
    let activo = true

    async function cargarBovinos() {
      const { data } = await supabase
        .from("bovinos")
        .select("id, arete, nombre")
        .order("arete", { ascending: true })

      if (!activo || !data) return

      setBovinos(
        data.map((b) => ({
          id: String(b.id ?? "").trim(),
          arete:
            b.arete !== null && b.arete !== undefined
              ? String(b.arete).trim()
              : "",
          nombre:
            b.nombre !== null && b.nombre !== undefined
              ? String(b.nombre).trim()
              : null,
        }))
      )
    }

    void cargarBovinos()
    return () => {
      activo = false
    }
  }, [supabase])

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 md:gap-6">
        <SectionCards bovinoId={bovinoId} />

        <div className="px-4 lg:px-6">
          <SelectorVacaDashboard
            value={bovinoId}
            onChange={setBovinoId}
            bovinos={bovinos}
          />
        </div>

        <div className="px-4 lg:px-6">
          <ChartAreaInteractive bovinoId={bovinoId} />
        </div>

        <div className="grid grid-cols-1 gap-6 px-4 lg:grid-cols-2 lg:px-6">
          <div>
            <ChartBarLabel bovinoId={bovinoId} />
          </div>
          <div>
            <ChartBarLabelCustom />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 px-4 lg:grid-cols-2 lg:px-6">
          <div>
            <DataTableRetiros />
          </div>
          <div>
            <ChartPieDonutText />
          </div>
        </div>
      </div>
    </div>
  )
}