import type { Metadata } from "next";
import Link from "next/link";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ExcelExportButton } from "@/components/admin/excel-export-button";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { CabeceraDineroTienda } from "@/components/admin/tienda/cabecera-dinero-tienda";
import { DineroTiendaSinPermiso } from "@/components/admin/tienda/dinero-tienda-sin-permiso";
import { getMe } from "@/lib/api/me";
import { getTiendaBalance } from "@/lib/api/inventory-server";
import { principal } from "@/lib/api/degradar";
import { todayCancun } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { periodoTiendaDeUrl, rangoPeriodoTienda, type Tono } from "@/lib/admin/inventario-utilidad";
import { TITULOS_TIENDA } from "@/lib/admin/titulos-pestana";
import { RUTAS_TIENDA, pantallaTienda, puedeVerDineroTienda } from "@/lib/admin/tienda";
import {
  ARCHIVO_EXCEL_BALANCE_TIENDA,
  AYUDA_BALANCE_TIENDA,
  AYUDA_CUENTA_CON_VUELATOUR,
  AYUDA_INVENTARIO_A_COSTO,
  AYUDA_NO_RESTAN,
  AYUDA_VENTAS_EN_DOLARES,
  ETIQUETA_EXCEL_BALANCE_TIENDA,
  KICKER_DINERO_TIENDA,
  RUTA_EXCEL_BALANCE_TIENDA,
  TITULO_BALANCE_NO_CARGO,
  TITULO_BALANCE_TIENDA,
  TITULO_CASCADA_TIENDA,
  TITULO_CUENTA_CON_VUELATOUR,
  TITULO_INVENTARIO_A_COSTO,
  TITULO_NO_RESTAN,
  TITULO_VENTAS_EN_DOLARES,
  cascadaBalanceTienda,
  cuentaConVuelatour,
  dolaresApartadosTienda,
  inventarioACostoTienda,
  noRestanTienda,
  type RenglonSuma,
} from "@/lib/admin/tienda-dinero";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_TIENDA.balance };

const CLASE_TONO: Record<Tono, string> = {
  positivo: "text-emerald-600 dark:text-emerald-400",
  negativo: "text-red-600 dark:text-red-400",
  neutro: "text-foreground",
};

/** Un dato con su conteo y sus cifras, cada moneda en SU renglón. */
function FilaSuma({ r, children }: { r: RenglonSuma; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3" data-suma={r.clave}>
      <div className="min-w-0 max-w-xl">
        <p className="text-sm font-medium">{r.etiqueta}</p>
        <p className="text-xs text-muted-foreground">{r.ayuda}</p>
        {children}
      </div>
      <div className="text-right">
        {r.montos.map((m, i) => (
          <p key={i} className="font-mono text-sm tabular-nums">
            {m}
          </p>
        ))}
        {r.nota && (
          <p className="max-w-64 text-xs text-muted-foreground" data-nota-suma>
            {r.nota}
          </p>
        )}
        <p className="text-xs text-muted-foreground">{r.cuantos}</p>
      </div>
    </div>
  );
}

/**
 * BALANCE DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API).
 * UNA llamada (`GET /v1/inventory/tienda/balance`) y CERO cálculos: la
 * cascada, lo que no resta, el inventario y la cuenta con VuelaTour se
 * pintan con las cifras del API (`lib/admin/tienda-dinero.ts`). Los dólares
 * van siempre aparte de los pesos y un `null` se pinta «—», nunca 0.
 */
export default async function BalanceTiendaPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()]);
  // El dinero de la tienda lo ven Dirección, Administración y Coordinación
  // (mismo candado del API): a los demás se les dice, sin llamar al API.
  if (!puedeVerDineroTienda(me.rol)) {
    return <DineroTiendaSinPermiso seccion={KICKER_DINERO_TIENDA} titulo={TITULO_BALANCE_TIENDA} />;
  }
  const periodo = periodoTiendaDeUrl(sp.periodo);
  const rango = rangoPeriodoTienda(periodo, todayCancun());
  const cargado = await principal(getTiendaBalance(rango ?? {}));
  const b = cargado.datos;
  const dolares = b ? dolaresApartadosTienda(b) : [];
  const inv = b ? inventarioACostoTienda(b) : null;

  return (
    <div className="space-y-4" data-pantalla-tienda="balance">
      <CabeceraDineroTienda
        titulo={TITULO_BALANCE_TIENDA}
        ayuda={AYUDA_BALANCE_TIENDA}
        base={RUTAS_TIENDA.balance}
        periodo={periodo}
        rango={rango}
      >
        <ExcelExportButton
          path={RUTA_EXCEL_BALANCE_TIENDA}
          filename={ARCHIVO_EXCEL_BALANCE_TIENDA}
          label={ETIQUETA_EXCEL_BALANCE_TIENDA}
          query={{ desde: rango?.desde, hasta: rango?.hasta }}
        />
      </CabeceraDineroTienda>

      {!b ? (
        // El balance NO se pudo leer: jamás una cascada en ceros.
        <TarjetaErrorCarga titulo={TITULO_BALANCE_NO_CARGO} />
      ) : (
        <>
          <Card data-cascada-tienda>
            <CardHeader>
              <CardTitle>{TITULO_CASCADA_TIENDA}</CardTitle>
              <CardDescription>
                En pesos. Las ventas en dólares entran al tipo de cambio del día de cada venta.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-border">
                {cascadaBalanceTienda(b).map((r) => (
                  <div
                    key={r.clave}
                    data-renglon={r.clave}
                    className={cn(
                      "flex items-baseline justify-between gap-4 py-2",
                      r.clave === "resultado" && "border-t-2 border-brand-500/40",
                    )}
                  >
                    <dt className="min-w-0">
                      <span className={cn("text-sm", r.fuerte ? "font-semibold" : "font-medium")}>
                        <span aria-hidden className="inline-block w-5 text-muted-foreground">
                          {r.signo}
                        </span>
                        {r.etiqueta}
                      </span>
                      {r.detalle && <p className="pl-5 text-xs text-muted-foreground">{r.detalle}</p>}
                    </dt>
                    <dd
                      className={cn(
                        "whitespace-nowrap font-mono tabular-nums",
                        r.clave === "resultado" ? "text-2xl font-semibold" : r.fuerte ? "text-lg font-semibold" : "text-base",
                        CLASE_TONO[r.tono],
                      )}
                    >
                      {r.pesos}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          {/* Los avisos los redacta el API: se pintan tal cual. */}
          {b.avisos.length > 0 && (
            <ul className="space-y-2" data-avisos-tienda={b.avisos.length}>
              {b.avisos.map((a, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"
                >
                  <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Dólares SIEMPRE aparte de los pesos: solo si hay ventas sin T.C. */}
          {dolares.length > 0 && (
            <Card data-dolares-aparte>
              <CardHeader>
                <CardTitle className="text-base">{TITULO_VENTAS_EN_DOLARES}</CardTitle>
                <CardDescription>{AYUDA_VENTAS_EN_DOLARES}</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="divide-y divide-border">
                  {dolares.map((r) => (
                    <div key={r.clave} className="flex items-baseline justify-between gap-4 py-2">
                      <dt className="text-sm">{r.etiqueta}</dt>
                      <dd className="font-mono text-sm tabular-nums">{r.dolares}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          <Card data-no-restan>
            <CardHeader>
              <CardTitle className="text-base">{TITULO_NO_RESTAN}</CardTitle>
              <CardDescription>{AYUDA_NO_RESTAN}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                {noRestanTienda(b).map((r) => (
                  <FilaSuma key={r.clave} r={r}>
                    {r.clave === "por_registrar" && b.mercancia_por_registrar.n > 0 && (
                      <Link
                        href={RUTAS_TIENDA.gastos}
                        prefetch={false}
                        className="mt-1 inline-block text-xs text-brand-300 underline underline-offset-2 hover:text-foreground"
                        data-enlace-por-registrar
                      >
                        Registrarla como compra en {pantallaTienda("gastos")} ›
                      </Link>
                    )}
                  </FilaSuma>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card data-inventario-a-costo>
              <CardHeader>
                <CardTitle className="text-base">{TITULO_INVENTARIO_A_COSTO}</CardTitle>
                <CardDescription>{AYUDA_INVENTARIO_A_COSTO}</CardDescription>
              </CardHeader>
              {inv && (
                <CardContent className="space-y-1">
                  <p className="font-mono text-2xl font-semibold tabular-nums">{inv.pesos}</p>
                  {inv.dolaresSinTc && (
                    <p className="text-sm tabular-nums text-amber-700 dark:text-amber-400">{inv.dolaresSinTc}</p>
                  )}
                  <p className="text-sm text-muted-foreground">{inv.existencia}</p>
                  {inv.notaTc && <p className="text-xs text-muted-foreground/80">{inv.notaTc}</p>}
                </CardContent>
              )}
            </Card>

            <Card data-cuenta-con-vuelatour>
              <CardHeader>
                <CardTitle className="text-base">{TITULO_CUENTA_CON_VUELATOUR}</CardTitle>
                <CardDescription>{AYUDA_CUENTA_CON_VUELATOUR}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {cuentaConVuelatour(b).map((r) => (
                    <FilaSuma key={r.clave} r={r} />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
