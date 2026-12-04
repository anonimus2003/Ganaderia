"use client"

import * as React from "react"
import { TrendingUp } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts"
import { createClient } from "@/lib/client"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface OrdenoRow {
  id: string
  bovino_id: string
  fecha: string
  litros: number | string
  jornada: string | null
  concentrado_kg: number | string | null
  created_at: string | null
}

interface OcupacionPotreroRow {
  id: number
  potrero_id: number | string
  bovino_id: string
  fecha_entrada: string
  fecha_salida: string | null
}

interface PotreroRow {
  id: number | string
  nombre?: string | null
  codigo?: string | null
}

interface LechePorPotreroItem {
  potreroKey: string
  potreroNombre: string
  litrosTotales: number
  promedioPorOrdeno: number
  registrosOrdeno: number
  bovinosUnicos: number
}

interface SeriePotreroItem {
  periodo: string
  litros: number
  ordenos: number
  bovinos: number
}

type VistaModo = "top5" | "bottom5" | "detalle"
type AgrupacionDetalle = "dia" | "mes"

const PALETA_TOP5 = [
  "#059669", // emerald-600
  "#10b981", // emerald-500
  "#14b8a6", // teal-500
  "#06b6d4", // cyan-500
  "#0ea5e9", // sky-500
]

const PALETA_BOTTOM5 = [
  "#ea580c", // orange-600
  "#f97316", // orange-500
  "#f59e0b", // amber-500
  "#eab308", // yellow-500
  "#84cc16", // lime-500
]

const PALETA_DETALLE = [
  "#2563eb", // blue-600
  "#3b82f6", // blue-500
  "#0ea5e9", // sky-500
  "#06b6d4", // cyan-500
  "#10b981", // emerald-500
]

const chartConfig = {
  litros: {
    label: "Litros de leche",
    color: "#10b981",
  },
} satisfies ChartConfig

function extraerFechaDia(fechaStr: string | null | undefined): string {
  return fechaStr ? fechaStr.slice(0, 10) : ""
}

function parsearTimestampBogota(fechaStr: string): number {
  const limpio = fechaStr.trim()
  if (!limpio) return Number.NaN
  const tieneZona = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(limpio)
  const iso = limpio.includes("T") ? limpio : limpio.replace(" ", "T")
  return new Date(tieneZona ? iso : `${iso}-05:00`).getTime()
}

function momentoEstimadoOrdenoMs(fila: OrdenoRow, fechaDia: string): number {
  const hora =
    fila.jornada === "Mañana"
      ? "06:00:00"
      : fila.jornada === "Tarde"
        ? "15:00:00"
        : "12:00:00"
  const estimado = new Date(`${fechaDia}T${hora}-05:00`).getTime()
  if (!Number.isNaN(estimado)) return estimado
  return fila.created_at ? parsearTimestampBogota(fila.created_at) : Number.NaN
}

function resolverPotreroEnFecha(
  fila: OrdenoRow,
  fechaOrdenoDia: string,
  ocupacionesPorBovino: Map<string, OcupacionPotreroRow[]>,
  nombresPotreros: Map<string, string>
): { key: string; nombre: string } {
  const lista = ocupacionesPorBovino.get(fila.bovino_id) ?? []
  const momentoRef = momentoEstimadoOrdenoMs(fila, fechaOrdenoDia)

  const ordenadas = [...lista].sort(
    (a, b) =>
      parsearTimestampBogota(b.fecha_entrada) -
      parsearTimestampBogota(a.fecha_entrada)
  )

  const match =
    (!Number.isNaN(momentoRef)
      ? ordenadas.find((oc) => {
          const entrada = parsearTimestampBogota(oc.fecha_entrada)
          if (Number.isNaN(entrada) || entrada > momentoRef) return false
          if (!oc.fecha_salida) return true
          const salida = parsearTimestampBogota(oc.fecha_salida)
          return Number.isNaN(salida) || salida >= momentoRef
        })
      : undefined) ??
    ordenadas.find((oc) => {
      const entradaDia = extraerFechaDia(oc.fecha_entrada)
      const salidaDia = oc.fecha_salida
        ? extraerFechaDia(oc.fecha_salida)
        : "9999-12-31"
      return entradaDia <= fechaOrdenoDia && salidaDia >= fechaOrdenoDia
    })

  if (!match) {
    return { key: "sin_potrero", nombre: "Sin potrero asignado" }
  }

  const pKey = String(match.potrero_id)
  return {
    key: pKey,
    nombre: nombresPotreros.get(pKey) ?? `Potrero ${pKey}`,
  }
}

async function fetchAllRows<T>(
  supabase: ReturnType<typeof createClient>,
  tableName: string,
  columns: string,
  orderBy: string
): Promise<{ rows: T[]; errorMsg: string | null }> {
  const pageSize = 1000
  let from = 0
  const all: T[] = []

  while (true) {
    const { data, error } = await supabase
      .from(tableName)
      .select(columns)
      .order(orderBy, { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) return { rows: all, errorMsg: error.message }

    const batch = (data ?? []) as T[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }

  return { rows: all, errorMsg: null }
}

function obtenerColorBarra(vista: VistaModo, index: number): string {
  if (vista === "top5") {
    return PALETA_TOP5[index % PALETA_TOP5.length]
  }
  if (vista === "bottom5") {
    return PALETA_BOTTOM5[index % PALETA_BOTTOM5.length]
  }
  return PALETA_DETALLE[index % PALETA_DETALLE.length]
}

export function ChartBarLabelCustom() {
  const supabase = React.useMemo(() => createClient(), [])

  const [ordenos, setOrdenos] = React.useState<OrdenoRow[]>([])
  const [ocupaciones, setOcupaciones] = React.useState<OcupacionPotreroRow[]>([])
  const [nombresPotreros, setNombresPotreros] = React.useState<
    Map<string, string>
  >(() => new Map())

  const [vista, setVista] = React.useState<VistaModo>("top5")
  const [agrupacion, setAgrupacion] = React.useState<AgrupacionDetalle>("dia")
  const [potreroId, setPotreroId] = React.useState<string>("")
  const [fechaDesde, setFechaDesde] = React.useState<string>("")
  const [fechaHasta, setFechaHasta] = React.useState<string>("")

  const [cargando, setCargando] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    let activo = true

    async function cargar() {
      setCargando(true)
      const [resOrdeno, resOcupacion, resPotreros] = await Promise.all([
        fetchAllRows<OrdenoRow>(
          supabase,
          "ordeño",
          "id, bovino_id, fecha, litros, jornada, concentrado_kg, created_at",
          "fecha"
        ),
        fetchAllRows<OcupacionPotreroRow>(
          supabase,
          "historial_ocupacion_potreros",
          "id, potrero_id, bovino_id, fecha_entrada, fecha_salida",
          "fecha_entrada"
        ),
        supabase.from("potreros").select("*"),
      ])

      if (!activo) return

      const err =
        resOrdeno.errorMsg ??
        resOcupacion.errorMsg ??
        resPotreros.error?.message ??
        null

      if (err) {
        setErrorMsg(err)
        setCargando(false)
        return
      }

      const mapa = new Map<string, string>()
      for (const raw of (resPotreros.data ?? []) as PotreroRow[]) {
        const idStr = String(raw.id)
        const etiqueta =
          (typeof raw.nombre === "string" && raw.nombre.trim()) ||
          (typeof raw.codigo === "string" && raw.codigo.trim()) ||
          `Potrero ${idStr}`
        mapa.set(idStr, etiqueta)
      }

      setOrdenos(resOrdeno.rows)
      setOcupaciones(resOcupacion.rows)
      setNombresPotreros(mapa)
      setErrorMsg(null)
      setCargando(false)
    }

    void cargar()
    return () => {
      activo = false
    }
  }, [supabase])

  const ocupacionesPorBovino = React.useMemo(() => {
    const map = new Map<string, OcupacionPotreroRow[]>()
    for (const oc of ocupaciones) {
      const list = map.get(oc.bovino_id) ?? []
      list.push(oc)
      map.set(oc.bovino_id, list)
    }
    return map
  }, [ocupaciones])

  const { rankingDesc, rankingAsc, detalleSeriesPorPotrero } = React.useMemo(() => {
    const acumulado = new Map<
      string,
      {
        potreroNombre: string
        litrosTotales: number
        registrosOrdeno: number
        bovinos: Set<string>
      }
    >()

    const porPotreroPeriodo = new Map<
      string,
      Map<string, { litros: number; ordenos: number; bovinos: Set<string> }>
    >()

    for (const fila of ordenos) {
      const litros = Number(fila.litros)
      const fechaDia = extraerFechaDia(fila.fecha)
      if (!Number.isFinite(litros) || litros <= 0 || !fechaDia) continue
      if (fechaDesde && fechaDia < fechaDesde) continue
      if (fechaHasta && fechaDia > fechaHasta) continue

      const potrero = resolverPotreroEnFecha(
        fila,
        fechaDia,
        ocupacionesPorBovino,
        nombresPotreros
      )

      const actual = acumulado.get(potrero.key) ?? {
        potreroNombre: potrero.nombre,
        litrosTotales: 0,
        registrosOrdeno: 0,
        bovinos: new Set<string>(),
      }
      actual.litrosTotales += litros
      actual.registrosOrdeno += 1
      actual.bovinos.add(fila.bovino_id)
      acumulado.set(potrero.key, actual)

      const clavePeriodo =
        agrupacion === "mes" ? fechaDia.slice(0, 7) : fechaDia
      let mapaPeriodos = porPotreroPeriodo.get(potrero.key)
      if (!mapaPeriodos) {
        mapaPeriodos = new Map()
        porPotreroPeriodo.set(potrero.key, mapaPeriodos)
      }
      const pEntry = mapaPeriodos.get(clavePeriodo) ?? {
        litros: 0,
        ordenos: 0,
        bovinos: new Set<string>(),
      }
      pEntry.litros += litros
      pEntry.ordenos += 1
      pEntry.bovinos.add(fila.bovino_id)
      mapaPeriodos.set(clavePeriodo, pEntry)
    }

    const items: LechePorPotreroItem[] = Array.from(acumulado.entries()).map(
      ([potreroKey, val]) => ({
        potreroKey,
        potreroNombre: val.potreroNombre,
        litrosTotales: Number(val.litrosTotales.toFixed(1)),
        promedioPorOrdeno:
          val.registrosOrdeno > 0
            ? Number((val.litrosTotales / val.registrosOrdeno).toFixed(1))
            : 0,
        registrosOrdeno: val.registrosOrdeno,
        bovinosUnicos: val.bovinos.size,
      })
    )

    const desc = [...items].sort((a, b) => b.litrosTotales - a.litrosTotales)
    const asc = items
      .filter((i) => i.potreroKey !== "sin_potrero")
      .sort((a, b) => a.litrosTotales - b.litrosTotales)

    return {
      rankingDesc: desc,
      rankingAsc: asc,
      detalleSeriesPorPotrero: porPotreroPeriodo,
    }
  }, [ordenos, ocupacionesPorBovino, nombresPotreros, fechaDesde, fechaHasta, agrupacion])

  React.useEffect(() => {
    if (rankingDesc.length === 0) return
    if (!rankingDesc.some((p) => p.potreroKey === potreroId)) {
      const inicial =
        rankingDesc.find((p) => p.potreroKey !== "sin_potrero") ??
        rankingDesc[0]
      setPotreroId(inicial.potreroKey)
    }
  }, [rankingDesc, potreroId])

  const serieDetalle = React.useMemo<SeriePotreroItem[]>(() => {
    const mapa = detalleSeriesPorPotrero.get(potreroId)
    if (!mapa) return []
    return Array.from(mapa.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodo, val]) => ({
        periodo,
        litros: Number(val.litros.toFixed(1)),
        ordenos: val.ordenos,
        bovinos: val.bovinos.size,
      }))
  }, [detalleSeriesPorPotrero, potreroId])

  const potreroElegido = rankingDesc.find((p) => p.potreroKey === potreroId)

  const chartData = React.useMemo(() => {
    if (vista === "top5") {
      return rankingDesc.slice(0, 5).map((p, idx) => ({
        key: p.potreroKey,
        etiqueta: p.potreroNombre,
        litros: p.litrosTotales,
        color: obtenerColorBarra("top5", idx),
        detalle: `Prom: ${p.promedioPorOrdeno} L/ordeño · ${p.bovinosUnicos} bovinos`,
      }))
    }
    if (vista === "bottom5") {
      return rankingAsc.slice(0, 5).map((p, idx) => ({
        key: p.potreroKey,
        etiqueta: p.potreroNombre,
        litros: p.litrosTotales,
        color: obtenerColorBarra("bottom5", idx),
        detalle: `Prom: ${p.promedioPorOrdeno} L/ordeño · ${p.bovinosUnicos} bovinos`,
      }))
    }
    return serieDetalle.map((s, idx) => ({
      key: s.periodo,
      etiqueta: s.periodo,
      litros: s.litros,
      color: obtenerColorBarra("detalle", idx),
      detalle: `${s.ordenos} ordeños · ${s.bovinos} bovinos`,
    }))
  }, [vista, rankingDesc, rankingAsc, serieDetalle])

  return (
    <Card className="border-emerald-500/20 bg-gradient-to-b from-emerald-500/[0.03] to-transparent">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-emerald-950 dark:text-emerald-100">
              Producción de Leche por Potrero
            </CardTitle>
            <CardDescription>
              {vista === "top5"
                ? "Top 5 potreros con mayor producción de leche (clic en una barra para ver su historial)"
                : vista === "bottom5"
                  ? "Top 5 potreros con menor producción de leche"
                  : `Historial de ${potreroElegido?.potreroNombre ?? "potrero"} agrupado por ${agrupacion === "dia" ? "día" : "mes"}`}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={vista === "top5" ? "default" : "outline"}
              className={
                vista === "top5"
                  ? "h-8 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                  : "h-8 border-emerald-500/30 text-xs hover:bg-emerald-500/10"
              }
              onClick={() => setVista("top5")}
            >
              Top 5 más
            </Button>
            <Button
              type="button"
              size="sm"
              variant={vista === "bottom5" ? "default" : "outline"}
              className={
                vista === "bottom5"
                  ? "h-8 bg-amber-600 text-xs text-white hover:bg-amber-700"
                  : "h-8 border-amber-500/30 text-xs hover:bg-amber-500/10"
              }
              onClick={() => setVista("bottom5")}
            >
              Top 5 menos
            </Button>
            <Button
              type="button"
              size="sm"
              variant={vista === "detalle" ? "default" : "outline"}
              className={
                vista === "detalle"
                  ? "h-8 bg-blue-600 text-xs text-white hover:bg-blue-700"
                  : "h-8 border-blue-500/30 text-xs hover:bg-blue-500/10"
              }
              onClick={() => setVista("detalle")}
            >
              Por potrero
            </Button>
          </div>
        </div>

        {/* Barra compacta de filtros */}
        <div className="flex flex-wrap items-center gap-2">
          {vista === "detalle" && (
            <>
              <Select
                value={potreroId}
                onValueChange={(val) => {
                  if (val) setPotreroId(val)
                }}
              >
                <SelectTrigger className="h-8 w-48 text-xs">
                  <SelectValue placeholder="Elegir potrero">
                    {(value: string | null) =>
                      rankingDesc.find((p) => p.potreroKey === value)
                        ?.potreroNombre ?? "Elegir potrero"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {rankingDesc.map((p) => (
                    <SelectItem key={p.potreroKey} value={p.potreroKey}>
                      {p.potreroNombre} ({p.litrosTotales} L)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={agrupacion}
                onValueChange={(val) => {
                  if (val === "dia" || val === "mes") setAgrupacion(val)
                }}
              >
                <SelectTrigger className="h-8 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dia">Por día</SelectItem>
                  <SelectItem value="mes">Por mes</SelectItem>
                </SelectContent>
              </Select>
            </>
          )}

          <Input
            type="date"
            aria-label="Desde"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="h-8 w-36 text-xs"
          />
          <Input
            type="date"
            aria-label="Hasta"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="h-8 w-36 text-xs"
          />
          {(fechaDesde || fechaHasta) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => {
                setFechaDesde("")
                setFechaHasta("")
              }}
            >
              Limpiar fechas
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {cargando ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Cruzando registros de ordeño y potreros...
          </div>
        ) : errorMsg ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-destructive">
            {errorMsg}
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            No hay registros de ordeño para los filtros seleccionados
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[260px] w-full">
            <BarChart
              accessibilityLayer
              data={chartData}
              margin={{ top: 24, right: 8, left: 8 }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                className="stroke-muted/60"
              />
              <XAxis
                dataKey="etiqueta"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
              />
              <YAxis hide />
              <ChartTooltip
                cursor={{ fill: "rgba(16, 185, 129, 0.08)", radius: 8 }}
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, _name, item) => {
                      const payload = item?.payload as
                        | { litros: number; detalle: string; color?: string }
                        | undefined
                      return (
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: payload?.color ?? "#10b981",
                            }}
                          />
                          <span>
                            {Number(value ?? 0).toLocaleString("es-CO")} L ·{" "}
                            {payload?.detalle ?? ""}
                          </span>
                        </span>
                      )
                    }}
                  />
                }
              />
              <Bar
                dataKey="litros"
                radius={[8, 8, 2, 2]}
                className={vista !== "detalle" ? "cursor-pointer" : undefined}
                onClick={(data) => {
                  if (vista === "detalle") return
                  const key = (data?.payload as { key?: string } | undefined)
                    ?.key
                  if (key) {
                    setPotreroId(key)
                    setVista("detalle")
                  }
                }}
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`${entry.key}-${index}`}
                    fill={entry.color}
                    className="transition-opacity duration-200 hover:opacity-85"
                  />
                ))}
                <LabelList
                  position="top"
                  offset={12}
                  className="fill-foreground font-medium tabular-nums"
                  fontSize={12}
                  formatter={(val: unknown) => `${Number(val ?? 0)} L`}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>

      <CardFooter className="flex-col items-start gap-1 text-sm">
        {vista === "detalle" && potreroElegido ? (
          <div className="flex items-center gap-2 font-medium text-blue-700 dark:text-blue-400">
            {potreroElegido.potreroNombre}:{" "}
            {potreroElegido.litrosTotales.toLocaleString("es-CO")} L totales (
            {potreroElegido.promedioPorOrdeno} L/ordeño ·{" "}
            {potreroElegido.bovinosUnicos} bovinos)
            <TrendingUp className="h-4 w-4" />
          </div>
        ) : rankingDesc[0] ? (
          <div className="flex flex-wrap items-center gap-2 font-medium">
            <span className="text-emerald-700 dark:text-emerald-400">
              Mayor producción: {rankingDesc[0].potreroNombre} (
              {rankingDesc[0].litrosTotales.toLocaleString("es-CO")} L)
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-amber-700 dark:text-amber-400">
              Menor: {rankingAsc[0]?.potreroNombre ?? "-"} (
              {rankingAsc[0]?.litrosTotales.toLocaleString("es-CO") ?? 0} L)
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
        ) : null}
      </CardFooter>
    </Card>
  )
}