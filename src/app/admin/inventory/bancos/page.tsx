import type { Metadata } from "next";
import Link from "next/link";
import { BuildingLibraryIcon } from "@heroicons/react/24/outline";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/admin/empty-state";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { CabeceraDineroTienda } from "@/components/admin/tienda/cabecera-dinero-tienda";
import { DineroTiendaSinPermiso } from "@/components/admin/tienda/dinero-tienda-sin-permiso";
import { TiendaBancosTable, type FilaBancoTienda } from "@/components/admin/tienda/tienda-bancos-table";
import { getMe } from "@/lib/api/me";
import { listGastosAll } from "@/lib/api/expenses-server";
import { principal } from "@/lib/api/degradar";
import { todayCancun } from "@/lib/datetime";
import { periodoTiendaDeUrl, rangoPeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { rolVeRuta } from "@/lib/admin/nav-items";
import { TITULOS_TIENDA } from "@/lib/admin/titulos-pestana";
import { RUTAS_TIENDA, UNIDAD_TIENDA, puedeVerDineroTienda } from "@/lib/admin/tienda";
import { KICKER_DINERO_TIENDA } from "@/lib/admin/tienda-dinero";
import {
  AYUDA_BANCOS_TIENDA,
  DESCRIPCION_SIN_PAGOS_BANCO,
  ETIQUETA_ABRIR_CONCILIACION,
  HREF_CONCILIACION,
  TEXTO_CONCILIACION_OTRO_ROL,
  TITULO_BANCOS_TIENDA,
  TITULO_GASTOS_TIENDA_NO_CARGARON,
  TITULO_SIN_PAGOS_BANCO,
  contadoresBanco,
  esPagoPorBanco,
  notaParcialesBanco,
  ordenarParaBancos,
} from "@/lib/admin/tienda-gastos";
import type { Gasto } from "@/types/expenses";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_TIENDA.bancos };

/** Solo lo que la tabla pinta. */
function filaDe(g: Gasto): FilaBancoTienda {
  return {
    id: g.id,
    fecha_gasto: g.fecha_gasto,
    categoria: g.categoria,
    monto: g.monto,
    moneda: g.moneda,
    medio_pago: g.medio_pago,
    tarjeta_terminacion: g.tarjeta_terminacion,
    cuenta: g.cuenta ?? null,
    compra_id: g.compra_id ?? null,
    compra: g.compra ?? null,
    proveedor: g.proveedor ?? null,
    notas: g.notas,
    lugar: g.lugar,
    conciliado: g.conciliado,
    monto_vinculado: g.monto_vinculado ?? null,
    faltante: g.faltante ?? null,
  };
}

/**
 * BANCOS DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API): lo
 * que la tienda pagó por banco (tarjeta, transferencia, Paywise, pago
 * domiciliado) y si ya cruzó con el estado de cuenta. Las cuentas son de
 * VuelaTour y la conciliación NO se parte por unidad: aquí solo se MIRA el
 * estado (mismo `estadoBancoGasto` de la columna «Banco» de Gastos) y se
 * enlaza a Conciliación. UNA consulta: la misma lista de Gastos de la tienda,
 * filtrada aquí a los pagos bancarios.
 */
export default async function BancosTiendaPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()]);
  if (!puedeVerDineroTienda(me.rol)) {
    return <DineroTiendaSinPermiso seccion={KICKER_DINERO_TIENDA} titulo={TITULO_BANCOS_TIENDA} />;
  }
  const periodo = periodoTiendaDeUrl(sp.periodo);
  const rango = rangoPeriodoTienda(periodo, todayCancun());
  const cargado = await principal(listGastosAll({ unidad: UNIDAD_TIENDA, ...(rango ?? {}) }));
  const pagos = cargado.datos ? ordenarParaBancos(cargado.datos.data.filter(esPagoPorBanco)) : null;
  const contadores = pagos ? contadoresBanco(pagos) : null;
  // Conciliación la abren Administración y Facturación (y Dirección).
  const puedeConciliar = rolVeRuta(me.rol, HREF_CONCILIACION, me.permisos);

  return (
    <div className="space-y-6" data-pantalla-tienda="bancos">
      <CabeceraDineroTienda
        titulo={TITULO_BANCOS_TIENDA}
        ayuda={AYUDA_BANCOS_TIENDA}
        base={RUTAS_TIENDA.bancos}
        periodo={periodo}
        rango={rango}
      >
        {puedeConciliar && (
          <Link
            href={HREF_CONCILIACION}
            className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-abrir-conciliacion
          >
            {ETIQUETA_ABRIR_CONCILIACION} ›
          </Link>
        )}
      </CabeceraDineroTienda>

      {!pagos || !contadores ? (
        // La lista NO se pudo leer: jamás «sin pagos».
        <TarjetaErrorCarga titulo={TITULO_GASTOS_TIENDA_NO_CARGARON} />
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2" data-contadores-banco>
            <div
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3"
              data-contador="conciliados"
            >
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Conciliados</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {contadores.conciliados}
              </dd>
              <p className="mt-1 text-xs text-muted-foreground">Ya cruzaron con el estado de cuenta.</p>
            </div>
            <div
              className={
                contadores.porConciliar > 0
                  ? "rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3"
                  : "rounded-xl border border-border bg-card px-4 py-3"
              }
              data-contador="por-conciliar"
            >
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Por conciliar</dt>
              <dd
                className={
                  contadores.porConciliar > 0
                    ? "mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-600 dark:text-rose-400"
                    : "mt-1 font-mono text-2xl font-semibold tabular-nums"
                }
              >
                {contadores.porConciliar}
              </dd>
              <p className="mt-1 text-xs text-muted-foreground">
                {["Falta encontrar su cargo en el banco.", notaParcialesBanco(contadores)].filter(Boolean).join(" ")}
              </p>
            </div>
          </dl>
          {!puedeConciliar && <p className="text-xs text-muted-foreground">{TEXTO_CONCILIACION_OTRO_ROL}</p>}

          {pagos.length === 0 ? (
            <EmptyState
              icon={BuildingLibraryIcon}
              title={TITULO_SIN_PAGOS_BANCO}
              description={DESCRIPCION_SIN_PAGOS_BANCO}
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <TiendaBancosTable gastos={pagos.map(filaDe)} puedeConciliar={puedeConciliar} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
