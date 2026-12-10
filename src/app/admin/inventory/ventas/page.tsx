import type { Metadata } from "next";
import Link from "next/link";
import { PaperAirplaneIcon, TagIcon } from "@heroicons/react/24/outline";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/admin/empty-state";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { CabeceraDineroTienda } from "@/components/admin/tienda/cabecera-dinero-tienda";
import { DineroTiendaSinPermiso } from "@/components/admin/tienda/dinero-tienda-sin-permiso";
import { TiendaVentasTable } from "@/components/admin/tienda/tienda-ventas-table";
import { getMe } from "@/lib/api/me";
import { getTiendaVentas } from "@/lib/api/inventory-server";
import { principal } from "@/lib/api/degradar";
import { todayCancun } from "@/lib/datetime";
import { periodoTiendaDeUrl, rangoPeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { TITULOS_TIENDA } from "@/lib/admin/titulos-pestana";
import { RUTAS_TIENDA, puedeVerDineroTienda } from "@/lib/admin/tienda";
import {
  AYUDA_VENDER_A_AVION,
  AYUDA_VENTAS_TIENDA,
  DESCRIPCION_SIN_VENTAS,
  ETIQUETA_VENDER_A_AVION,
  HREF_VENDER_A_AVION,
  KICKER_DINERO_TIENDA,
  TITULO_SIN_VENTAS,
  TITULO_VENTAS_NO_CARGARON,
  TITULO_VENTAS_TIENDA,
  totalesVentasTienda,
} from "@/lib/admin/tienda-dinero";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_TIENDA.ventas };

/**
 * VENTAS DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API): lo
 * que la tienda le vendió a los aviones. UNA llamada (`GET
 * /v1/inventory/tienda/ventas`); la lista y los totales son del API.
 *
 * «Vender a un avión» lleva a Inventario: la venta ES la salida de bodega
 * (descuenta existencias y le carga la pieza al avión) y su diálogo necesita
 * el producto, la flota, las ubicaciones y el tipo de cambio — abrirlo aquí
 * costaría cuatro consultas más por pantalla para repetir lo que Inventario
 * ya tiene a un clic.
 */
export default async function VentasTiendaPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()]);
  if (!puedeVerDineroTienda(me.rol)) {
    return <DineroTiendaSinPermiso seccion={KICKER_DINERO_TIENDA} titulo={TITULO_VENTAS_TIENDA} />;
  }
  const periodo = periodoTiendaDeUrl(sp.periodo);
  const rango = rangoPeriodoTienda(periodo, todayCancun());
  const cargado = await principal(getTiendaVentas(rango ?? {}));
  const datos = cargado.datos;

  return (
    <div className="space-y-6" data-pantalla-tienda="ventas">
      <CabeceraDineroTienda
        titulo={TITULO_VENTAS_TIENDA}
        ayuda={AYUDA_VENTAS_TIENDA}
        base={RUTAS_TIENDA.ventas}
        periodo={periodo}
        rango={rango}
      />

      {/* El acceso grande a la venta: se hace desde Inventario. */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-500/30 bg-brand-600/10 px-5 py-4"
        data-vender-a-avion
      >
        <p className="max-w-2xl text-sm text-muted-foreground">{AYUDA_VENDER_A_AVION}</p>
        <Link
          href={HREF_VENDER_A_AVION}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-base font-semibold text-white transition-colors hover:bg-brand-700 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PaperAirplaneIcon className="h-5 w-5" aria-hidden />
          {ETIQUETA_VENDER_A_AVION}
        </Link>
      </div>

      {!datos ? (
        // Las ventas NO se pudieron leer: jamás «sin ventas».
        <TarjetaErrorCarga titulo={TITULO_VENTAS_NO_CARGARON} />
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-totales-ventas>
            {totalesVentasTienda(datos.totales).map((t) => (
              <div key={t.clave} className="rounded-xl border border-border bg-card px-4 py-3" data-total={t.clave}>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">{t.etiqueta}</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">{t.valor}</dd>
                {t.nota && <p className="mt-1 text-xs text-muted-foreground">{t.nota}</p>}
              </div>
            ))}
          </dl>

          {datos.ventas.length === 0 ? (
            <EmptyState icon={TagIcon} title={TITULO_SIN_VENTAS} description={DESCRIPCION_SIN_VENTAS} />
          ) : (
            <Card>
              <CardContent className="p-0">
                <TiendaVentasTable ventas={datos.ventas} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
