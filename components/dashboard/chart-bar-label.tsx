"use client"

import * as React from "react"
import { TrendingDown, TrendingUp } from "lucide-react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis } from "recharts"
import { createClient } from "@/lib/client"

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

export const description = "A bar chart with a label for livestock weightings"

interface PesajeRow {
  id: string
  bovino_id?: string | null
  fecha: string
  peso_kgs: number | string
  condicion_corporal: number | string | null
  ganancia_diaria_kg: number | string | null
  bovinos?: {
    arete?: string | null
    nombre?: string | null
  } | null
}

interface PuntoPesajeIndividual {
  id: string
  fechaISO: string
  etiquetaEje: string
  fechaTitulo: string
  pesoKg: number
  animalLabel: string
}

const chartConfig = {
  pesoKg: {
    label: "Peso (kg)",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

function formatoFechaEje(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.slice(0, 10).split("-").map(Number)
  const fecha = new Date(Date.UTC(anio, mes - 1, dia || 1))
  const mesTexto = fecha
    .toLocaleDateString("es-CO", {
      timeZone: "UTC",
      month: "short",
    })
    .replace(".", "")
  const mesCap = mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1)
  return `${String(dia).padStart(2, "0")} ${mesCap}`
}

function formatoFechaCompleta(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.slice(0, 10).split("-").map(Number)
  const fecha = new Date(Date.UTC(anio, mes - 1, dia || 1))
  const texto = fecha.toLocaleDateString("es-CO", {
    timeZone: "UTC",
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

async function obtenerTodosLosPesajes(
  supabase: ReturnType<typeof createClient>,
  bovinoId?: string
): Promise<{ rows: PesajeRow[]; errorMsg: string | null }> {
  const pageSize = 1000
  let from = 0
  const todasLasFilas: PesajeRow[] = []

  while (true) {
    let query = supabase
      .from("pesajes")
      .select(
        "id, bovino_id, fecha, peso_kgs, condicion_corporal, ganancia_diaria_kg, bovinos(arete, nombre)"
      )
      .order("fecha", { ascending: true })

    if (bovinoId && bovinoId !== "ALL") {
      query = query.eq("bovino_id", bovinoId)
    }

    const { data, error } = await query.range(from, from + pageSize - 1)

    if (error) {
      return { rows: todasLasFilas, errorMsg: error.message }
    }

    const lote = (data ?? []) as unknown as PesajeRow[]
    todasLasFilas.push(...lote)

    if (lote.length < pageSize) {
      break
    }
    from += pageSize
  }

  return { rows: todasLasFilas, errorMsg: null }
}

export function ChartBarLabel({
  bovinoId = "ALL",
}: {
  bovinoId?: string
}) {
  const supabase = React.useMemo(() => createClient(), [])
  const [datosPesajes, setDatosPesajes] = React.useState<PuntoPesajeIndividual[]>([])
  const [cargando, setCargando] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    let activo = true

    async function cargarPesajes() {
      setCargando(true)
      const { rows, errorMsg: err } = await obtenerTodosLosPesajes(
        supabase,
        bovinoId
      )

      if (!activo) return

      if (err) {
        setErrorMsg(err)
        setDatosPesajes([])
        setCargando(false)
        return
      }

      const serie: PuntoPesajeIndividual[] = []

      for (const fila of rows) {
        const peso = Number(fila.peso_kgs)
        const fechaStr = fila.fecha?.slice(0, 10)
        if (!Number.isFinite(peso) || peso <= 0 || !fechaStr || fechaStr.length < 10) {
          continue
        }

        const arete = fila.bovinos?.arete?.trim()
        const nombre = fila.bovinos?.nombre?.trim()
        const animalLabel = arete
          ? nombre
            ? `${arete} (${nombre})`
            : arete
          : fila.bovino_id
            ? fila.bovino_id.slice(0, 8)
            : "Animal"

        serie.push({
          id: fila.id,
          fechaISO: fechaStr,
          etiquetaEje: formatoFechaEje(fechaStr),
          fechaTitulo: formatoFechaCompleta(fechaStr),
          pesoKg: Number(peso.toFixed(1)),
          animalLabel,
        })
      }

      setDatosPesajes(serie)
      setErrorMsg(null)
      setCargando(false)
    }

    void cargarPesajes()
    return () => {
      activo = false
    }
  }, [supabase, bovinoId])

  const variacionUltimoPct = React.useMemo(() => {
    if (datosPesajes.length < 2) return null
    const anterior = datosPesajes[datosPesajes.length - 2].pesoKg
    const actual = datosPesajes[datosPesajes.length - 1].pesoKg
    if (anterior <= 0) return null
    return Number((((actual - anterior) / anterior) * 100).toFixed(1))
  }, [datosPesajes])

  const esTodoElHato = !bovinoId || bovinoId === "ALL"
  const mostrarEtiquetasEncima = datosPesajes.length <= 25
  const intervaloEjeX =
    datosPesajes.length > 40 ? Math.ceil(datosPesajes.length / 10) : 0

  const rangoTexto =
    datosPesajes.length > 0
      ? `${datosPesajes[0].fechaTitulo} – ${datosPesajes[datosPesajes.length - 1].fechaTitulo} (${datosPesajes.length} registros)`
      : "Sin registros de pesajes"

  const subePeso = (variacionUltimoPct ?? 0) >= 0

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {esTodoElHato
            ? "Pesajes - Todos los Registros (kg)"
            : "Pesajes del Animal (kg)"}
        </CardTitle>
        <CardDescription>{rangoTexto}</CardDescription>
      </CardHeader>
      <CardContent>
        {cargando ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Cargando pesajes...
          </div>
        ) : errorMsg ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-destructive">
            {errorMsg}
          </div>
        ) : datosPesajes.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            No hay pesajes registrados en public.pesajes
          </div>
        ) : (
          <ChartContainer config={chartConfig}>
            <BarChart
              accessibilityLayer
              data={datosPesajes}
              margin={{
                top: mostrarEtiquetasEncima ? 24 : 8,
              }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="etiquetaEje"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                interval={intervaloEjeX}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, _name, item) => {
                      const peso = Number(value ?? 0)
                      const punto = item?.payload as
                        | PuntoPesajeIndividual
                        | undefined
                      if (!punto) return `${peso.toLocaleString("es-CO")} kg`
                      return esTodoElHato
                        ? `${peso.toLocaleString("es-CO")} kg · ${punto.animalLabel} (${punto.fechaTitulo})`
                        : `${peso.toLocaleString("es-CO")} kg · ${punto.fechaTitulo}`
                    }}
                  />
                }
              />
              <Bar
                dataKey="pesoKg"
                fill="var(--color-pesoKg)"
                radius={datosPesajes.length > 60 ? 2 : 8}
              >
                {mostrarEtiquetasEncima && (
                  <LabelList
                    position="top"
                    offset={12}
                    className="fill-foreground tabular-nums"
                    fontSize={12}
                    formatter={(val: unknown) => `${Number(val ?? 0)} kg`}
                  />
                )}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 text-sm">
        <div className="flex gap-2 leading-none font-medium">
          {variacionUltimoPct !== null ? (
            <>
              {subePeso
                ? `Último pesaje +${variacionUltimoPct}% frente al registro anterior`
                : `Último pesaje ${variacionUltimoPct}% frente al registro anterior`}
              {subePeso ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
            </>
          ) : (
            <>
              Pesajes individuales registrados en public.pesajes
              <TrendingUp className="h-4 w-4" />
            </>
          )}
        </div>
        <div className="leading-none text-muted-foreground">
          {esTodoElHato
            ? "Mostrando todos los pesajes registrados sin promediar"
            : "Mostrando todos los pesajes del animal seleccionado sin promediar"}
        </div>
      </CardFooter>
    </Card>
  )
}