import type { Metadata } from "next";
import Link from "next/link";
import { BanknotesIcon } from "@heroicons/react/24/outline";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/admin/empty-state";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { CabeceraDineroTienda } from "@/components/admin/tienda/cabecera-dinero-tienda";
import { DineroTiendaSinPermiso } from "@/components/admin/tienda/dinero-tienda-sin-permiso";
import { RegistrarGastoTiendaDialog } from "@/components/admin/tienda/registrar-gasto-tienda-dialog";
import { TiendaGastosTable, type FilaGastoTienda } from "@/components/admin/tienda/tienda-gastos-table";
import { getMe } from "@/lib/api/me";
import { listGastosAll } from "@/lib/api/expenses-server";
import { principal } from "@/lib/api/degradar";
import { todayCancun } from "@/lib/datetime";
import { periodoTiendaDeUrl, rangoPeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { TITULOS_TIENDA } from "@/lib/admin/titulos-pestana";
import { RUTAS_TIENDA, UNIDAD_TIENDA, pantallaTienda, puedeVerDineroTienda } from "@/lib/admin/tienda";
import { KICKER_DINERO_TIENDA } from "@/lib/admin/tienda-dinero";
import {
  AYUDA_GASTOS_TIENDA,
  CLASES_GASTO_TIENDA,
  DESCRIPCION_SIN_GASTOS_TIENDA,
  ORDEN_CLASES_GASTO_TIENDA,
  TITULO_GASTOS_TIENDA,
  TITULO_GASTOS_TIENDA_NO_CARGARON,
  TITULO_SIN_GASTOS_TIENDA,
  conteoPorClase,
} from "@/lib/admin/tienda-gastos";
import type { Gasto } from "@/types/expenses";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_TIENDA.gastos };

/** Solo lo que la tabla pinta (el resto del gasto no viaja al navegador). */
function filaDe(g: Gasto): FilaGastoTienda {
  return {
    id: g.id,
    fecha_gasto: g.fecha_gasto,
    categoria: g.categoria,
    monto: g.monto,
    moneda: g.moneda,
    medio_pago: g.medio_pago,
    compra_id: g.compra_id ?? null,
    compra: g.compra ?? null,
    proveedor: g.proveedor ?? null,
    notas: g.notas,
    lugar: g.lugar,
    conciliado: g.conciliado,
    monto_vinculado: g.monto_vinculado ?? null,
    faltante: g.faltante ?? null,
    foto_url: g.foto_url,
  };
}

/**
 * GASTOS DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API): todo
 * el dinero que salió por la tienda — `GET /v1/expenses?unidad=TIENDA` del
 * periodo —, cada renglón con su tipo: «Pago de compra» (enlaza a su compra),
 * «Mercancía por registrar» (se registra como compra desde aquí) o «Gasto de
 * la tienda». UNA consulta (solo pagina si la tienda pasa de 200 gastos en el
 * periodo: nunca un corte silencioso). El panel NO suma dinero: los totales
 * los da Balance.
 */
export default async function GastosTiendaPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()]);
  if (!puedeVerDineroTienda(me.rol)) {
    return <DineroTiendaSinPermiso seccion={KICKER_DINERO_TIENDA} titulo={TITULO_GASTOS_TIENDA} />;
  }
  const periodo = periodoTiendaDeUrl(sp.periodo);
  const rango = rangoPeriodoTienda(periodo, todayCancun());
  // `unidad=TIENDA` NO se tolera en un API previo: releer sin él traería
  // TODOS los gastos como si fueran de la tienda. Si falla, se dice.
  const cargado = await principal(listGastosAll({ unidad: UNIDAD_TIENDA, ...(rango ?? {}) }));
  const gastos = cargado.datos?.data ?? null;
  const conteo = gastos ? conteoPorClase(gastos) : null;

  return (
    <div className="space-y-3" data-pantalla-tienda="gastos">
      <CabeceraDineroTienda
        titulo={TITULO_GASTOS_TIENDA}
        ayuda={AYUDA_GASTOS_TIENDA}
        base={RUTAS_TIENDA.gastos}
        periodo={periodo}
        rango={rango}
      >
        <RegistrarGastoTiendaDialog />
      </CabeceraDineroTienda>

      {!gastos || !conteo ? (
        // La lista NO se pudo leer: jamás «sin gastos».
        <TarjetaErrorCarga titulo={TITULO_GASTOS_TIENDA_NO_CARGARON} />
      ) : (
        <>
          {/* Qué es cada tipo y cuántos hay, en UN renglón (10-dic-2026: la
              tabla es lo importante; la explicación de cada tipo sale al pasar
              el cursor). Se cuentan renglones; el dinero, en Balance. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5" data-leyenda-gastos-tienda>
              {ORDEN_CLASES_GASTO_TIENDA.map((clase) => {
                const info = CLASES_GASTO_TIENDA[clase];
                return (
                  <li key={clase} className="flex items-center gap-1.5" title={info.ayuda} data-clase={clase}>
                    <Badge variant="outline" className={info.cls}>
                      {info.etiqueta}
                    </Badge>
                    <span className="font-mono text-sm font-semibold tabular-nums text-foreground">{conteo[clase]}</span>
                  </li>
                );
              })}
            </ul>
            <p>
              ¿Cuánto suma cada tipo?{" "}
              <Link
                href={RUTAS_TIENDA.balance}
                prefetch={false}
                className="underline underline-offset-2 hover:text-foreground"
              >
                Está en {pantallaTienda("balance")} ›
              </Link>
            </p>
          </div>

          {gastos.length === 0 ? (
            <EmptyState
              icon={BanknotesIcon}
              title={TITULO_SIN_GASTOS_TIENDA}
              description={DESCRIPCION_SIN_GASTOS_TIENDA}
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <TiendaGastosTable gastos={gastos.map(filaDe)} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
