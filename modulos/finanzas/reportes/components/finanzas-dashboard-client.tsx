"use client"

import * as React from "react"
import { createClient } from "@/lib/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SectionCards } from "@/modulos/finanzas/reportes/components/section-cards"
import { ChartIngresosDonut } from "@/modulos/finanzas/reportes/components/ChartIngresosDonut"
import { ChartEgresosDonut } from "@/modulos/finanzas/reportes/components/ChartEgresosDonut"

export type ModoFiltroPeriodo = "mes" | "anio" | "rango" | "todo"

export interface CajaMovimientoRow {
  id: string
  tipo: "ingreso" | "egreso"
  categoria: string
  valor_unitario?: number | string
  cantidad?: number | string
  monto: number | string
  fecha: string
}

export function obtenerFechaBogotaYMD(fechaIso: string): string | null {
  const date = new Date(fechaIso)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function formatoMesLegible(claveMes: string): string {
  const [anio, mes] = claveMes.split("-").map(Number)
  if (!anio || !mes) return claveMes
  const fecha = new Date(Date.UTC(anio, mes - 1, 1))
  const texto = fecha.toLocaleDateString("es-CO", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function FinanzasDashboardClient() {
  const supabase = React.useMemo(() => createClient(), [])

  const [movimientos, setMovimientos] = React.useState<CajaMovimientoRow[]>([])
  const [cargando, setCargando] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  const hoyYmd = React.useMemo(() => {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Bogota",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())
  }, [])

  const [modo, setModo] = React.useState<ModoFiltroPeriodo>("todo")
  const [mesSeleccionado, setMesSeleccionado] = React.useState<string>(() =>
    hoyYmd.slice(0, 7)
  )
  const [anioSeleccionado, setAnioSeleccionado] = React.useState<string>(() =>
    hoyYmd.slice(0, 4)
  )
  const [fechaDesde, setFechaDesde] = React.useState<string>(() =>
    `${hoyYmd.slice(0, 7)}-01`
  )
  const [fechaHasta, setFechaHasta] = React.useState<string>(() => hoyYmd)

  React.useEffect(() => {
    let activo = true

    async function cargarCaja() {
      setCargando(true)
      const { data, error } = await supabase
        .from("caja")
        .select("id, tipo, categoria, valor_unitario, cantidad, monto, fecha")
        .order("fecha", { ascending: false })

      if (!activo) return

      if (error) {
        setErrorMsg(error.message)
        setMovimientos([])
        setCargando(false)
        return
      }

      setMovimientos((data ?? []) as CajaMovimientoRow[])
      setErrorMsg(null)
      setCargando(false)
    }

    void cargarCaja()
    return () => {
      activo = false
    }
  }, [supabase])

  const aniosDisponibles = React.useMemo(() => {
    const setAnios = new Set<string>([hoyYmd.slice(0, 4)])
    for (const m of movimientos) {
      const ymd = obtenerFechaBogotaYMD(m.fecha)
      if (ymd) setAnios.add(ymd.slice(0, 4))
    }
    return Array.from(setAnios).sort((a, b) => b.localeCompare(a))
  }, [movimientos, hoyYmd])

  const mesesDisponibles = React.useMemo(() => {
    const setMeses = new Set<string>([hoyYmd.slice(0, 7)])
    for (const m of movimientos) {
      const ymd = obtenerFechaBogotaYMD(m.fecha)
      if (ymd) setMeses.add(ymd.slice(0, 7))
    }
    return Array.from(setMeses).sort((a, b) => b.localeCompare(a))
  }, [movimientos, hoyYmd])

  const movimientosFiltrados = React.useMemo(() => {
    if (modo === "todo") return movimientos

    return movimientos.filter((fila) => {
      const ymd = obtenerFechaBogotaYMD(fila.fecha)
      if (!ymd) return false

      if (modo === "mes") {
        return Boolean(mesSeleccionado) && ymd.startsWith(mesSeleccionado)
      }
      if (modo === "anio") {
        return (
          Boolean(anioSeleccionado) && ymd.startsWith(`${anioSeleccionado}-`)
        )
      }
      if (modo === "rango") {
        if (fechaDesde && ymd < fechaDesde) return false
        if (fechaHasta && ymd > fechaHasta) return false
        return true
      }
      return true
    })
  }, [movimientos, modo, mesSeleccionado, anioSeleccionado, fechaDesde, fechaHasta])

  const etiquetaPeriodo = React.useMemo(() => {
    if (modo === "mes") return `Mes: ${formatoMesLegible(mesSeleccionado)}`
    if (modo === "anio") return `Año: ${anioSeleccionado}`
    if (modo === "rango") {
      return `Del ${fechaDesde || "inicio"} al ${fechaHasta || "hoy"}`
    }
    return "Todo el historial"
  }, [modo, mesSeleccionado, anioSeleccionado, fechaDesde, fechaHasta])

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="mx-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 lg:mx-6">
        <div className="flex flex-col">
          <span className="text-sm font-semibold">
            Filtro económico por fecha
          </span>
          <span className="text-xs text-muted-foreground">
            Aplica a las tarjetas y gráficas · {etiquetaPeriodo}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={modo}
            onValueChange={(val) =>
              setModo((val as ModoFiltroPeriodo) || "todo")
            }
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Periodo" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="todo">Todo</SelectItem>
                <SelectItem value="mes">Por mes</SelectItem>
                <SelectItem value="anio">Por año</SelectItem>
                <SelectItem value="rango">Entre fechas</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          {modo === "mes" && (
            <Select
              value={mesSeleccionado}
              onValueChange={(val) => setMesSeleccionado(val || mesSeleccionado)}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Selecciona mes" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {mesesDisponibles.map((m) => (
                    <SelectItem key={m} value={m}>
                      {formatoMesLegible(m)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}

          {modo === "anio" && (
            <Select
              value={anioSeleccionado}
              onValueChange={(val) =>
                setAnioSeleccionado(val || anioSeleccionado)
              }
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Año" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {aniosDisponibles.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}

          {modo === "rango" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="filtro-desde" className="text-xs">
                  Desde
                </Label>
                <Input
                  id="filtro-desde"
                  type="date"
                  className="w-36"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Label htmlFor="filtro-hasta" className="text-xs">
                  Hasta
                </Label>
                <Input
                  id="filtro-hasta"
                  type="date"
                  className="w-36"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                />
              </div>
            </div>
          )}

          {modo !== "todo" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModo("todo")}
            >
              Ver todo
            </Button>
          )}
        </div>
      </div>

      <SectionCards
        movimientos={movimientosFiltrados}
        todosLosMovimientos={movimientos}
        cargando={cargando}
        errorMsg={errorMsg}
        etiquetaPeriodo={etiquetaPeriodo}
      />

      <div className="grid grid-cols-1 gap-6 px-4 lg:grid-cols-2 lg:px-6">
        <div>
          <ChartIngresosDonut
            movimientos={movimientosFiltrados}
            todosLosMovimientos={movimientos}
            cargando={cargando}
            errorMsg={errorMsg}
            etiquetaPeriodo={etiquetaPeriodo}
          />
        </div>
        <div>
          <ChartEgresosDonut
            movimientos={movimientosFiltrados}
            todosLosMovimientos={movimientos}
            cargando={cargando}
            errorMsg={errorMsg}
            etiquetaPeriodo={etiquetaPeriodo}
          />
        </div>
      </div>
    </div>
  )
}