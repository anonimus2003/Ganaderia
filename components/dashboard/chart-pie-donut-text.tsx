"use client"

import * as React from "react"
import { TrendingUp } from "lucide-react"
import { Label, Pie, PieChart } from "recharts"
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

export const description = "A donut chart with text for cattle categories"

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

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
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

  const categoriaPrincipal = datosCategorias[0] ?? null
  const porcentajePrincipal =
    categoriaPrincipal && totalAnimales > 0
      ? Number(((categoriaPrincipal.cantidad / totalAnimales) * 100).toFixed(1))
      : 0

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>Bovinos por Categoría</CardTitle>
        <CardDescription>Distribución del hato activo</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {cargando ? (
          <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
            Cargando categorías...
          </div>
        ) : errorMsg ? (
          <div className="flex h-[250px] items-center justify-center px-4 text-center text-sm text-destructive">
            {errorMsg}
          </div>
        ) : datosCategorias.length === 0 ? (
          <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
            No hay bovinos activos registrados
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[250px]"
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
                innerRadius={60}
                strokeWidth={5}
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
                            y={viewBox.cy}
                            className="fill-foreground text-3xl font-bold"
                          >
                            {totalAnimales.toLocaleString("es-CO")}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy || 0) + 24}
                            className="fill-muted-foreground"
                          >
                            Bovinos
                          </tspan>
                        </text>
                      )
                    }
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="flex-col gap-2 text-sm">
        <div className="flex items-center gap-2 leading-none font-medium">
          {categoriaPrincipal ? (
            <>
              Mayor grupo: {categoriaPrincipal.categoriaLabel} ({porcentajePrincipal}%)
              <TrendingUp className="h-4 w-4" />
            </>
          ) : (
            <>
              Distribución por categoría en public.bovinos
              <TrendingUp className="h-4 w-4" />
            </>
          )}
        </div>
        <div className="leading-none text-muted-foreground">
          {datosCategorias.length > 0
            ? `${datosCategorias.length} ${datosCategorias.length === 1 ? "categoría registrada" : "categorías registradas"} en animales activos`
            : "Mostrando total de bovinos activos por categoría"}
        </div>
      </CardFooter>
    </Card>
  )
}