"use client"

import * as React from "react"
import { createClient } from "@/lib/client"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface BovinoFiltroItem {
  id: string
  arete: string
  nombre: string | null
}

interface SelectorVacaDashboardProps {
  value: string
  onChange: (bovinoId: string) => void
  bovinos?: BovinoFiltroItem[]
}

function formatearEtiquetaBovino(b: BovinoFiltroItem): string {
  const arete = b.arete.trim()
  const nombre = b.nombre?.trim() ?? ""

  if (arete && nombre) return `${arete} — ${nombre}`
  if (nombre) return nombre
  if (arete) return arete
  return `ID ${b.id.slice(0, 8)}`
}

export function SelectorVacaDashboard({
  value,
  onChange,
  bovinos: initialBovinos = [],
}: SelectorVacaDashboardProps) {
  const supabase = React.useMemo(() => createClient(), [])
  const [bovinos, setBovinos] =
    React.useState<BovinoFiltroItem[]>(initialBovinos)
  const [cargando, setCargando] = React.useState(initialBovinos.length === 0)

  React.useEffect(() => {
    if (initialBovinos.length > 0) {
      setBovinos(initialBovinos)
      setCargando(false)
      return
    }

    let activo = true
    async function cargarBovinos() {
      setCargando(true)
      const { data } = await supabase
        .from("bovinos")
        .select("id, arete, nombre")
        .order("arete", { ascending: true })

      if (!activo) return

      setBovinos(
        (data ?? []).map((b) => ({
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
      setCargando(false)
    }

    void cargarBovinos()
    return () => {
      activo = false
    }
  }, [supabase, initialBovinos])

  const bovinoSeleccionado = React.useMemo(
    () => bovinos.find((b) => b.id === value) ?? null,
    [bovinos, value]
  )

  const textoSeleccionado = React.useMemo(() => {
    if (!value || value === "ALL") return "Todas las vacas"
    if (bovinoSeleccionado) return formatearEtiquetaBovino(bovinoSeleccionado)
    return cargando ? "Cargando..." : "Todas las vacas"
  }, [value, bovinoSeleccionado, cargando])

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
      <div className="flex flex-col">
        <span className="text-sm font-medium">Indicadores por vaca</span>
        <span className="text-xs text-muted-foreground">
          Filtra días en lactancia, producción de leche y pesajes por animal o consulta todo el hato
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Label htmlFor="filtro-vaca-dashboard" className="text-sm">
          Vaca:
        </Label>
        <Select
          value={value}
          onValueChange={(nextVal) => onChange(String(nextVal ?? "ALL"))}
        >
          <SelectTrigger id="filtro-vaca-dashboard" className="w-64 truncate">
            <SelectValue placeholder="Todas las vacas">
              {textoSeleccionado}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="ALL">Todas las vacas</SelectItem>
              {bovinos.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {formatearEtiquetaBovino(b)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}