"use client"

import * as React from "react"
import { TrendingUp, TrendingDown } from "lucide-react"
import { Label, Pie, PieChart } from "recharts"
import type { CajaMovimientoRow } from "@/modulos/finanzas/reportes/components/finanzas-dashboard-client"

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

export const description = "A donut chart showing active expense categories"

interface CategoriaEgresoItem {
  key: string
  categoria: string
  monto: number
  fill: string
}

const CATEGORIAS_EGRESO = [
  "Concentrado y suplementos",
  "Medicamentos y sanidad",
  "Mantenimiento de potreros",
  "Salarios y jornales",
  "Insumos y herramientas",
  "Servicios y transporte",
  "Otros egresos",
] as const

const COLORES_EGRESO = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#64748b",
] as const

function normalizarClaveCategoria(categoria: string): string {
  return (
    categoria
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "categoria"
  )
}

function formatearMonedaCorta(valor: number): string {
  if (Math.abs(valor) >= 1_000_000) {
    return `$${(valor / 1_000_000).toFixed(1)}M`
  }
  if (Math.abs(valor) >= 1_000) {
    return `$${Math.round(valor / 1_000)}k`
  }
  return `$${Math.round(valor).toLocaleString("es-CO")}`
}

function formatearMonedaCompleta(valor: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(valor)
}

interface ChartEgresosDonutProps {
  movimientos: CajaMovimientoRow[]
  todosLosMovimientos?: CajaMovimientoRow[]
  cargando?: boolean
  errorMsg?: string | null
  etiquetaPeriodo?: string
}

export function ChartEgresosDonut({
  movimientos,
  todosLosMovimientos,
  cargando = false,
  errorMsg = null,
  etiquetaPeriodo = "Todo el historial",
}: ChartEgresosDonutProps) {
  const baseComparacion = todosLosMovimientos ?? movimientos

  const { categoriasData, variacionMesPct } = React.useMemo(() => {
    const totalesPorCategoria = new Map<string, number>()

    for (const fila of movimientos) {
      if (fila.tipo !== "egreso") continue
      const monto = Number(fila.monto)
      if (!Number.isFinite(monto) || monto <= 0) continue

      const categoriaLimpia = fila.categoria?.trim() || "Otros egresos"
      totalesPorCategoria.set(
        categoriaLimpia,
        (totalesPorCategoria.get(categoriaLimpia) ?? 0) + monto
      )
    }

    const itemsActivos: CategoriaEgresoItem[] = Array.from(
      totalesPorCategoria.entries()
    )
      .filter(([, monto]) => monto > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([categoria, monto], index) => {
        const idxColor = CATEGORIAS_EGRESO.indexOf(
          categoria as (typeof CATEGORIAS_EGRESO)[number]
        )
        const colorAsignado =
          idxColor >= 0
            ? COLORES_EGRESO[idxColor % COLORES_EGRESO.length]
            : COLORES_EGRESO[index % COLORES_EGRESO.length]

        return {
          key: `${normalizarClaveCategoria(categoria)}_${index}`,
          categoria,
          monto,
          fill: colorAsignado,
        }
      })

    const ahora = new Date()
    const mesActual = ahora.getMonth()
    const anioActual = ahora.getFullYear()
    const fechaMesAnterior = new Date(anioActual, mesActual - 1, 1)
    const mesAnterior = fechaMesAnterior.getMonth()
    const anioAnterior = fechaMesAnterior.getFullYear()

    let egresosMesActual = 0
    let egresosMesAnterior = 0

    for (const fila of baseComparacion) {
      if (fila.tipo !== "egreso") continue
      const monto = Number(fila.monto)
      if (!Number.isFinite(monto) || monto <= 0 || !fila.fecha) continue

      const fecha = new Date(fila.fecha)
      if (Number.isNaN(fecha.getTime())) continue

      if (
        fecha.getFullYear() === anioActual &&
        fecha.getMonth() === mesActual
      ) {
        egresosMesActual += monto
      } else if (
        fecha.getFullYear() === anioAnterior &&
        fecha.getMonth() === mesAnterior
      ) {
        egresosMesAnterior += monto
      }
    }

    const variacion =
      egresosMesAnterior > 0
        ? Number(
            (
              ((egresosMesActual - egresosMesAnterior) / egresosMesAnterior) *
              100
            ).toFixed(1)
          )
        : null

    return { categoriasData: itemsActivos, variacionMesPct: variacion }
  }, [movimientos, baseComparacion])

  const totalEgresos = React.useMemo(() => {
    return categoriasData.reduce((acc, curr) => acc + curr.monto, 0)
  }, [categoriasData])

  const chartConfig = React.useMemo(() => {
    const config: ChartConfig = {
      monto: {
        label: "Egresos (COP)",
      },
    }

    for (const item of categoriasData) {
      config[item.key] = {
        label: item.categoria,
        color: item.fill,
      }
    }

    return config
  }, [categoriasData])

  const bajoControl = (variacionMesPct ?? 0) <= 0

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-2 text-center">
        <CardTitle>¿En qué se va el dinero? (Egresos)</CardTitle>
        <CardDescription>{etiquetaPeriodo}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col items-center justify-center gap-4 pb-2">
        {cargando ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Cargando egresos...
          </div>
        ) : errorMsg ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-destructive">
            {errorMsg}
          </div>
        ) : categoriasData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-muted-foreground">
            No hay categorías con egresos en este periodo
          </div>
        ) : (
          <>
            <ChartContainer
              config={chartConfig}
              className="mx-auto aspect-square h-[210px] w-full max-w-[230px]"
            >
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      hideLabel
                      formatter={(_value, _name, item) => {
                        const punto = item?.payload as
                          | CategoriaEgresoItem
                          | undefined
                        const montoReal = punto?.monto ?? 0
                        const pct =
                          totalEgresos > 0
                            ? ((montoReal / totalEgresos) * 100).toFixed(1)
                            : "0"
                        return `${punto?.categoria ?? "Egreso"}: ${formatearMonedaCompleta(montoReal)} (${pct}%)`
                      }}
                    />
                  }
                />
                <Pie
                  data={categoriasData}
                  dataKey="monto"
                  nameKey="categoria"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={90}
                  paddingAngle={categoriasData.length > 1 ? 2 : 0}
                  strokeWidth={2}
                >
                  <Label
                    content={({ viewBox }) => {
                      if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                        return (
                          <text
                            x={viewBox.cx}
                            y={viewBox.cy}
                            textAnchor="middle"
                            dominantBaseline="middle"
                          >
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy || 0) - 8}
                              className="fill-muted-foreground text-[11px] font-medium"
                            >
                              Total Egresos
                            </tspan>
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy || 0) + 12}
                              className="fill-foreground text-sm font-bold tabular-nums"
                            >
                              {formatearMonedaCorta(totalEgresos)}
                            </tspan>
                          </text>
                        )
                      }
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>

            <div className="grid w-full grid-cols-1 gap-1.5 border-t pt-3 text-xs sm:grid-cols-2">
              {categoriasData.map((item) => {
                const pct =
                  totalEgresos > 0
                    ? ((item.monto / totalEgresos) * 100).toFixed(1)
                    : "0"
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.fill }}
                      />
                      <span
                        className="truncate font-medium"
                        title={item.categoria}
                      >
                        {item.categoria}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatearMonedaCorta(item.monto)}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </CardContent>

      <CardFooter className="flex-col gap-1.5 pt-2 text-sm">
        <div className="flex items-center gap-2 leading-none font-medium">
          {variacionMesPct !== null ? (
            <>
              {variacionMesPct > 0
                ? `Egresos +${variacionMesPct}% este mes`
                : `Egresos ${variacionMesPct}% este mes`}
              {bajoControl ? (
                <TrendingDown className="h-4 w-4" />
              ) : (
                <TrendingUp className="h-4 w-4" />
              )}
            </>
          ) : (
            `Total: ${formatearMonedaCompleta(totalEgresos)}`
          )}
        </div>
        <div className="leading-none text-muted-foreground">
          Datos en tiempo real desde public.caja
        </div>
      </CardFooter>
    </Card>
  )
}

export default ChartEgresosDonut