"use client"

import * as React from "react"
import type { CajaMovimientoRow } from "@/modulos/finanzas/reportes/components/finanzas-dashboard-client"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ScaleIcon, TrendingUpIcon, TrendingDownIcon } from "lucide-react"

interface ResumenMetrica {
  total: number
  variacionPct: number | null
  tendenciaPositiva: boolean
}

interface ResumenCaja {
  ingresos: ResumenMetrica
  egresos: ResumenMetrica
  utilidadNeta: number
  variacionUtilidadPct: number | null
  margenGananciaPct: number | null
  variacionMargenPts: number | null
  puntoEquilibrioCop: number
  coberturaEquilibrioPct: number | null
  diferenciaEquilibrioCop: number
  litrosEquilibrio: number | null
  precioLitroPromedio: number | null
  sinDatos: boolean
}

function calcularVariacionPct(actual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return Number((((actual - anterior) / Math.abs(anterior)) * 100).toFixed(1))
}

function formatearMoneda(valor: number): string {
  const seguro = typeof valor === "number" && Number.isFinite(valor) ? valor : 0
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(seguro)
}

function formatearPorcentaje(
  valor: number | null | undefined,
  incluirSigno = true
): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "—"
  const signo = incluirSigno && valor > 0 ? "+" : ""
  return `${signo}${valor.toFixed(1)}%`
}

interface SectionCardsProps {
  movimientos: CajaMovimientoRow[]
  todosLosMovimientos?: CajaMovimientoRow[]
  cargando?: boolean
  errorMsg?: string | null
  etiquetaPeriodo?: string
}

export function SectionCards({
  movimientos,
  todosLosMovimientos,
  cargando = false,
  errorMsg = null,
  etiquetaPeriodo = "Todo el historial",
}: SectionCardsProps) {
  const baseComparacion = todosLosMovimientos ?? movimientos

  const resumen = React.useMemo<ResumenCaja>(() => {
    if (!movimientos || movimientos.length === 0) {
      return {
        ingresos: { total: 0, variacionPct: null, tendenciaPositiva: true },
        egresos: { total: 0, variacionPct: null, tendenciaPositiva: false },
        utilidadNeta: 0,
        variacionUtilidadPct: null,
        margenGananciaPct: null,
        variacionMargenPts: null,
        puntoEquilibrioCop: 0,
        coberturaEquilibrioPct: null,
        diferenciaEquilibrioCop: 0,
        litrosEquilibrio: null,
        precioLitroPromedio: null,
        sinDatos: true,
      }
    }

    const ahora = new Date()
    const mesActual = ahora.getMonth()
    const anioActual = ahora.getFullYear()

    const fechaMesAnterior = new Date(anioActual, mesActual - 1, 1)
    const mesAnterior = fechaMesAnterior.getMonth()
    const anioAnterior = fechaMesAnterior.getFullYear()

    let totalIngresos = 0
    let totalEgresos = 0

    let ingresosMesActual = 0
    let ingresosMesAnterior = 0
    let egresosMesActual = 0
    let egresosMesAnterior = 0

    let totalMontoLeche = 0
    let totalCantidadLeche = 0

    for (const fila of movimientos) {
      const montoRaw = Number(fila.monto)
      const cantidadRaw = Number(fila.cantidad)
      const unitarioRaw = Number(fila.valor_unitario)

      const cantidadValida =
        Number.isFinite(cantidadRaw) && cantidadRaw > 0 ? cantidadRaw : 1
      const monto =
        Number.isFinite(montoRaw) && montoRaw > 0
          ? montoRaw
          : Number.isFinite(unitarioRaw) && unitarioRaw > 0
            ? unitarioRaw * cantidadValida
            : 0

      if (!Number.isFinite(monto) || monto <= 0) continue

      if (fila.tipo === "ingreso") {
        totalIngresos += monto
        if (fila.categoria === "Venta de leche" && cantidadValida > 0) {
          totalMontoLeche += monto
          totalCantidadLeche += cantidadValida
        }
      } else if (fila.tipo === "egreso") {
        totalEgresos += monto
      }
    }

    for (const fila of baseComparacion) {
      const montoRaw = Number(fila.monto)
      const cantidadRaw = Number(fila.cantidad)
      const unitarioRaw = Number(fila.valor_unitario)

      const cantidadValida =
        Number.isFinite(cantidadRaw) && cantidadRaw > 0 ? cantidadRaw : 1
      const monto =
        Number.isFinite(montoRaw) && montoRaw > 0
          ? montoRaw
          : Number.isFinite(unitarioRaw) && unitarioRaw > 0
            ? unitarioRaw * cantidadValida
            : 0

      if (!Number.isFinite(monto) || monto <= 0 || !fila.fecha) continue

      const fecha = new Date(fila.fecha)
      if (Number.isNaN(fecha.getTime())) continue

      const esMesActual =
        fecha.getFullYear() === anioActual && fecha.getMonth() === mesActual
      const esMesAnterior =
        fecha.getFullYear() === anioAnterior && fecha.getMonth() === mesAnterior

      if (fila.tipo === "ingreso") {
        if (esMesActual) ingresosMesActual += monto
        else if (esMesAnterior) ingresosMesAnterior += monto
      } else if (fila.tipo === "egreso") {
        if (esMesActual) egresosMesActual += monto
        else if (esMesAnterior) egresosMesAnterior += monto
      }
    }

    const utilidadNeta = totalIngresos - totalEgresos
    const utilidadMesActual = ingresosMesActual - egresosMesActual
    const utilidadMesAnterior = ingresosMesAnterior - egresosMesAnterior

    const margenGananciaPct =
      totalIngresos > 0
        ? Number(((utilidadNeta / totalIngresos) * 100).toFixed(1))
        : null

    const margenMesActual =
      ingresosMesActual > 0 ? (utilidadMesActual / ingresosMesActual) * 100 : null
    const margenMesAnterior =
      ingresosMesAnterior > 0
        ? (utilidadMesAnterior / ingresosMesAnterior) * 100
        : null

    const variacionMargenPts =
      margenMesActual !== null && margenMesAnterior !== null
        ? Number((margenMesActual - margenMesAnterior).toFixed(1))
        : null

    const varIngresos = calcularVariacionPct(ingresosMesActual, ingresosMesAnterior)
    const varEgresos = calcularVariacionPct(egresosMesActual, egresosMesAnterior)
    const varUtilidad = calcularVariacionPct(utilidadMesActual, utilidadMesAnterior)

    const puntoEquilibrioCop = totalEgresos
    const coberturaEquilibrioPct =
      puntoEquilibrioCop > 0
        ? Number(((totalIngresos / puntoEquilibrioCop) * 100).toFixed(1))
        : totalIngresos > 0
          ? 100
          : null
    const diferenciaEquilibrioCop = totalIngresos - puntoEquilibrioCop

    const precioLitroPromedio =
      totalCantidadLeche > 0 ? totalMontoLeche / totalCantidadLeche : null
    const litrosEquilibrio =
      precioLitroPromedio && precioLitroPromedio > 0
        ? Math.ceil(puntoEquilibrioCop / precioLitroPromedio)
        : null

    return {
      ingresos: {
        total: totalIngresos,
        variacionPct: varIngresos,
        tendenciaPositiva: (varIngresos ?? 0) >= 0,
      },
      egresos: {
        total: totalEgresos,
        variacionPct: varEgresos,
        tendenciaPositiva: (varEgresos ?? 0) <= 0,
      },
      utilidadNeta,
      variacionUtilidadPct: varUtilidad,
      margenGananciaPct,
      variacionMargenPts,
      puntoEquilibrioCop,
      coberturaEquilibrioPct,
      diferenciaEquilibrioCop,
      litrosEquilibrio,
      precioLitroPromedio,
      sinDatos: totalIngresos === 0 && totalEgresos === 0,
    }
  }, [movimientos, baseComparacion])

  const ingresosTotal = resumen.ingresos?.total ?? 0
  const egresosTotal = resumen.egresos?.total ?? 0
  const utilidadNeta = resumen.utilidadNeta ?? 0
  const puntoEquilibrioCop = resumen.puntoEquilibrioCop ?? 0
  const diferenciaEquilibrioCop = resumen.diferenciaEquilibrioCop ?? 0

  const utilidadPositiva = utilidadNeta >= 0
  const margenPositivo = (resumen.margenGananciaPct ?? 0) >= 0
  const equilibrioCubierto = diferenciaEquilibrioCop >= 0

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-5 dark:*:data-[slot=card]:bg-card">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Ingresos Totales</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {cargando ? "Cargando..." : formatearMoneda(ingresosTotal)}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {(resumen.ingresos?.tendenciaPositiva ?? true) ? (
                <TrendingUpIcon />
              ) : (
                <TrendingDownIcon />
              )}
              {formatearPorcentaje(resumen.ingresos?.variacionPct)}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {errorMsg
              ? errorMsg
              : resumen.sinDatos
                ? "Sin ingresos en este periodo"
                : (resumen.ingresos?.tendenciaPositiva ?? true)
                  ? "Ingresos al alza este mes"
                  : "Menor ingreso frente al mes anterior"}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">{etiquetaPeriodo}</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Egresos Totales</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {cargando ? "Cargando..." : formatearMoneda(egresosTotal)}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {(resumen.egresos?.tendenciaPositiva ?? false) ? (
                <TrendingDownIcon />
              ) : (
                <TrendingUpIcon />
              )}
              {formatearPorcentaje(resumen.egresos?.variacionPct)}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {errorMsg
              ? errorMsg
              : resumen.sinDatos
                ? "Sin egresos en este periodo"
                : (resumen.egresos?.tendenciaPositiva ?? false)
                  ? "Egresos contenidos frente al mes previo"
                  : "Mayor egreso frente al mes anterior"}
            <TrendingDownIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">{etiquetaPeriodo}</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Utilidad Neta</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {cargando ? "Cargando..." : formatearMoneda(utilidadNeta)}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {utilidadPositiva ? <TrendingUpIcon /> : <TrendingDownIcon />}
              {formatearPorcentaje(resumen.variacionUtilidadPct)}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {errorMsg
              ? errorMsg
              : resumen.sinDatos
                ? "Sin movimientos en este periodo"
                : utilidadPositiva
                  ? "Balance neto positivo"
                  : "Balance neto en déficit"}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">Ingresos menos egresos</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Margen Ganancia</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {cargando
              ? "Cargando..."
              : typeof resumen.margenGananciaPct === "number" &&
                  Number.isFinite(resumen.margenGananciaPct)
                ? `${resumen.margenGananciaPct.toFixed(1)}%`
                : "0.0%"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {margenPositivo ? <TrendingUpIcon /> : <TrendingDownIcon />}
              {typeof resumen.variacionMargenPts === "number" &&
              Number.isFinite(resumen.variacionMargenPts)
                ? `${resumen.variacionMargenPts > 0 ? "+" : ""}${resumen.variacionMargenPts.toFixed(1)} pts`
                : "—"}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {errorMsg
              ? errorMsg
              : resumen.sinDatos
                ? "Sin ingresos base para margen"
                : margenPositivo
                  ? "Rentabilidad sobre ingresos"
                  : "Margen por debajo de cero"}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">
            (Utilidad neta / Ingresos) × 100
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Punto de Equilibrio</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {cargando ? "Cargando..." : formatearMoneda(puntoEquilibrioCop)}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <ScaleIcon />
              {typeof resumen.coberturaEquilibrioPct === "number" &&
              Number.isFinite(resumen.coberturaEquilibrioPct)
                ? `${resumen.coberturaEquilibrioPct.toFixed(1)}%`
                : "—"}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {errorMsg
              ? errorMsg
              : resumen.sinDatos
                ? "Sin movimientos para calcular"
                : equilibrioCubierto
                  ? `Superado por ${formatearMoneda(diferenciaEquilibrioCop)}`
                  : `Faltan ${formatearMoneda(Math.abs(diferenciaEquilibrioCop))}`}
            <ScaleIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">
            {resumen.litrosEquilibrio && resumen.precioLitroPromedio
              ? `≈ ${resumen.litrosEquilibrio.toLocaleString("es-CO")} L a ${formatearMoneda(resumen.precioLitroPromedio)}/L`
              : "Ingreso mínimo para cubrir egresos"}
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}