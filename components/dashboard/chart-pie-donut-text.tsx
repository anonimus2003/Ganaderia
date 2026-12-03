"use client"

import * as React from "react"
import { Cell, Label, Pie, PieChart } from "recharts"
import { createClient } from "@/lib/client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export const description = "A donut chart with side category legend"

interface BovinoCategoriaRow {
  id: string
  categoria: string | null
  condicion: string
}

interface PuntoCategoria {
  categoriaKey: string
  categoriaLabel: string
  cantidad: number
  fill: string
}

// Paleta de colores inspirada en la imagen (naranja, verde, azul, púrpura, rojo, cian, índigo)
const CHART_COLORS = [
  "#b45309", // Naranja / Terracota
  "#2e8b57", // Verde bosque
  "#1d4ed8", // Azul fuerte
  "#6d28d9", // Púrpura
  "#be123c", // Carmesí
  "#0e7490", // Cian oscuro
  "#3730a3", // Índigo
  "#ca8a04", // Mostaza
]

function normalizarClave(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "sin_categoria"
}

export function ChartPieDonutText() {
  const supabase = React.useMemo(() => createClient(), [])
  const [datosCategorias, setDatosCategorias] = React.useState<PuntoCategoria[]>([])
  const [cargando, setCargando] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    let activo = true

    async function cargarCategorias() {
      setCargando(true)
      const { data, error } = await supabase
        .from("bovinos")
        .select("id, categoria, condicion")
        .eq("condicion", "Activo")

      if (!activo) return

      if (error) {
        setErrorMsg(error.message)
        setDatosCategorias([])
        setCargando(false)
        return
      }

      const filas = (data ?? []) as BovinoCategoriaRow[]
      const conteoPorCategoria = new Map<string, number>()

      for (const fila of filas) {
        const label = fila.categoria?.trim() || "Sin categoría"
        conteoPorCategoria.set(label, (conteoPorCategoria.get(label) ?? 0) + 1)
      }

      const ordenadas = Array.from(conteoPorCategoria.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label, cantidad], idx) => {
          const key = `${normalizarClave(label)}_${idx}`
          return {
            categoriaKey: key,
            categoriaLabel: label,
            cantidad,
            fill: CHART_COLORS[idx % CHART_COLORS.length],
          }
        })

      setDatosCategorias(ordenadas)
      setErrorMsg(null)
      setCargando(false)
    }

    void cargarCategorias()
    return () => {
      activo = false
    }
  }, [supabase])

  const totalAnimales = React.useMemo(() => {
    return datosCategorias.reduce((acc, curr) => acc + curr.cantidad, 0)
  }, [datosCategorias])

  const chartConfig = React.useMemo(() => {
    const config: ChartConfig = {
      cantidad: {
        label: "Animales",
      },
    }

    for (const item of datosCategorias) {
      config[item.categoriaKey] = {
        label: item.categoriaLabel,
        color: item.fill,
      }
    }

    return config
  }, [datosCategorias])

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center text-center pb-2">
        <CardTitle className="text-lg font-bold">Categorías del Hato</CardTitle>
        <CardDescription>
          Distribución poblacional actual ({totalAnimales.toLocaleString("es-CO")}{" "}
          {totalAnimales === 1 ? "animal activo" : "animales activos"})
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pt-2 pb-6">
        {cargando ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Cargando categorías...
          </div>
        ) : errorMsg ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-destructive">
            {errorMsg}
          </div>
        ) : datosCategorias.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            No hay bovinos activos registrados
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8">
            {/* Columna Izquierda: Gráfico de Dona */}
            <div className="w-[210px] h-[210px] shrink-0">
              <ChartContainer
                config={chartConfig}
                className="w-full h-full aspect-square"
              >
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        hideLabel
                        formatter={(value, _name, item) => {
                          const cant = Number(value ?? 0)
                          const punto = item?.payload as PuntoCategoria | undefined
                          const pct =
                            totalAnimales > 0
                              ? ((cant / totalAnimales) * 100).toFixed(1)
                              : "0"
                          return `${punto?.categoriaLabel ?? "Categoría"}: ${cant.toLocaleString("es-CO")} (${pct}%)`
                        }}
                      />
                    }
                  />
                  <Pie
                    data={datosCategorias}
                    dataKey="cantidad"
                    nameKey="categoriaLabel"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {datosCategorias.map((entry) => (
                      <Cell key={entry.categoriaKey} fill={entry.fill} />
                    ))}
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
                                y={viewBox.cy}
                                className="fill-foreground text-2xl font-bold"
                              >
                                {totalAnimales.toLocaleString("es-CO")}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) + 20}
                                className="fill-muted-foreground text-xs"
                              >
                                Activos
                              </tspan>
                            </text>
                          )
                        }
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
            </div>

            {/* Columna Derecha: Lista de Categorías con punto de color y cantidad */}
            <div className="flex flex-col justify-center w-full sm:w-auto min-w-[200px] max-w-[280px]">
              <span className="text-xs font-semibold text-muted-foreground mb-2.5">
                Categorías:
              </span>
              <ul className="flex flex-col gap-2">
                {datosCategorias.map((item) => (
                  <li
                    key={item.categoriaKey}
                    className="flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: item.fill }}
                      />
                      <span className="truncate font-medium text-foreground">
                        {item.categoriaLabel}
                      </span>
                    </div>
                    <span className="shrink-0 font-bold text-foreground">
                      {item.cantidad.toLocaleString("es-CO")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}