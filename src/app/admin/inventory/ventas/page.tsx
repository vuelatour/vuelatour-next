import type { Metadata } from "next";
import { TagIcon } from "@heroicons/react/24/outline";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/admin/empty-state";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { CabeceraDineroTienda } from "@/components/admin/tienda/cabecera-dinero-tienda";
import { DineroTiendaSinPermiso } from "@/components/admin/tienda/dinero-tienda-sin-permiso";
import { TiendaVentasTable } from "@/components/admin/tienda/tienda-ventas-table";
import { VenderAvion } from "@/components/admin/tienda/vender-avion";
import { getMe } from "@/lib/api/me";
import { getTiendaVentas } from "@/lib/api/inventory-server";
import { principal } from "@/lib/api/degradar";
import { todayCancun } from "@/lib/datetime";
import { periodoTiendaDeUrl, rangoPeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { TITULOS_TIENDA } from "@/lib/admin/titulos-pestana";
import { RUTAS_TIENDA, puedeVerDineroTienda } from "@/lib/admin/tienda";
import {
  AYUDA_VENTAS_TIENDA,
  DESCRIPCION_SIN_VENTAS,
  DESCRIPCION_SIN_VENTAS_SOLO_CONSULTA,
  KICKER_DINERO_TIENDA,
  TITULO_SIN_VENTAS,
  TITULO_VENTAS_NO_CARGARON,
  TITULO_VENTAS_TIENDA,
  totalesVentasTienda,
} from "@/lib/admin/tienda-dinero";
import { puedeVenderTienda } from "@/lib/admin/tienda-venta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_TIENDA.ventas };

/**
 * VENTAS DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API): lo
 * que la tienda le vendió a los aviones. UNA llamada (`GET
 * /v1/inventory/tienda/ventas`); la lista y los totales son del API.
 *
 * «Vender a un avión» se hace AQUÍ MISMO (10-dic-2026; antes mandaba a
 * Inventario y el operador no sabía qué hacer al llegar): el botón de la
 * cabecera abre la venta en dos pasos —la pieza y el avión—. La bodega y la
 * flota se piden al ABRIR el diálogo (`datosParaVenderAction`), no al cargar
 * la pantalla: Ventas sigue costando una sola consulta por visita.
 *
 * Pantalla COMPACTA: la cabecera, un renglón de totales y la tabla.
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
  // Vender = registrar la salida de bodega: mismos roles del API.
  const puedeVender = puedeVenderTienda(me.rol);

  return (
    <div className="space-y-3" data-pantalla-tienda="ventas">
      <CabeceraDineroTienda
        titulo={TITULO_VENTAS_TIENDA}
        ayuda={AYUDA_VENTAS_TIENDA}
        base={RUTAS_TIENDA.ventas}
        periodo={periodo}
        rango={rango}
      >
        {/* La venta, aquí mismo: pieza → avión. */}
        {puedeVender && <VenderAvion />}
      </CabeceraDineroTienda>

      {!datos ? (
        // Las ventas NO se pudieron leer: jamás «sin ventas».
        <TarjetaErrorCarga titulo={TITULO_VENTAS_NO_CARGARON} />
      ) : (
        <>
          {/* Los totales en UN renglón: la tabla es lo importante. */}
          <dl
            className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-xl border border-border bg-card px-4 py-2"
            data-totales-ventas
          >
            {totalesVentasTienda(datos.totales).map((t) => (
              <div key={t.clave} className="flex flex-wrap items-baseline gap-x-2" data-total={t.clave}>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">{t.etiqueta}</dt>
                <dd className="font-mono text-base font-semibold tabular-nums">{t.valor}</dd>
                {t.nota && <p className="text-xs text-muted-foreground">{t.nota}</p>}
              </div>
            ))}
          </dl>

          {datos.ventas.length === 0 ? (
            <EmptyState
              icon={TagIcon}
              title={TITULO_SIN_VENTAS}
              description={puedeVender ? DESCRIPCION_SIN_VENTAS : DESCRIPCION_SIN_VENTAS_SOLO_CONSULTA}
            />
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
