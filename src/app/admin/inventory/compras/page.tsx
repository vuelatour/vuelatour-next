import type { Metadata } from "next";
import { tituloCompras } from "@/lib/admin/titulos-pestana";
import Link from "next/link";
import { ShoppingCartIcon } from "@heroicons/react/24/outline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/admin/empty-state";
import { ComprasTable } from "@/components/admin/inventory/compras/compras-table";
import { ComprasGastosTable } from "@/components/admin/inventory/compras/compras-gastos-table";
import { RefaccionesPorConvertirTable } from "@/components/admin/inventory/compras/refacciones-por-convertir";
import { CompraRegistrarDialog } from "@/components/admin/inventory/compras/compra-registrar-dialog";
import { ImportCompraButton } from "@/components/admin/inventory/import-compra-button";
import { listComprasTodas } from "@/lib/api/compras-server";
import { listGastos } from "@/lib/api/expenses-server";
import type { Gasto } from "@/types/expenses";
import { listInventario } from "@/lib/api/inventory-server";
import { listProviders } from "@/lib/api/providers-server";
import { getTipoCambioOficial } from "@/lib/api/tipo-cambio-server";
import {
  AYUDA_FLUJO_COMPRAS,
  AYUDA_PANTALLA_COMPRAS_TIENDA,
  AYUDA_PESTANA_COMPRAS,
  DESCRIPCION_GASTOS_DE_COMPRAS,
  TITULO_GASTOS_DE_COMPRAS,
  TOPE_GASTOS_DE_COMPRAS,
  VACIO_GASTOS_DE_COMPRAS,
  avisoTopeGastosDeCompras,
  DESCRIPCION_REFACCIONES_POR_CONVERTIR,
  TITULO_REFACCIONES_POR_CONVERTIR,
  TOPE_REFACCIONES_POR_CONVERTIR,
  VACIO_REFACCIONES_POR_CONVERTIR,
  esRefaccionPorConvertir,
  ORDEN_PESTANAS_COMPRAS,
  PESTANAS_COMPRAS,
  VACIO_PESTANA_COMPRAS,
  contarPestanasCompras,
  filtrarComprasPorPestana,
  filtroComprasDeUrl,
  hrefPestanaCompras,
  type FiltroCompras,
} from "@/lib/admin/compras-estado";
import { Degradaciones } from "@/lib/api/degradar";
import { AvisoDegradado } from "@/components/admin/aviso-degradado";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  return { title: tituloCompras(filtroComprasDeUrl(sp.f)) };
}

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const sp = await searchParams;
  const filtro: FiltroCompras = filtroComprasDeUrl(sp.f);

  // Las COMPRAS son el dato principal (todas: las pestañas se reparten con
  // los estados que manda el API); proveedores y artículos solo llenan los
  // selectores de «Registrar compra» y degradan con aviso.
  // El T.C. oficial de hoy es solo la SUGERENCIA de «Ya la pagué» (best-effort).
  // «Gastos de compras» (6-nov-2026, invariante 118 del API): los pagos
  // ligados a una compra, apartados de Gastos; degrada con aviso (un API
  // previo no conoce `solo_compras` y NO se relee sin él: traería todo).
  const degradado = new Degradaciones();
  const [comprasRes, providersRes, itemsRes, tcOficialHoy, gastosComprasRes, refaccionesRes] = await Promise.all([
    listComprasTodas(),
    degradado.opcional("los proveedores", listProviders({ limit: 200 }), {
      data: [] as Awaited<ReturnType<typeof listProviders>>["data"],
    }),
    degradado.opcional("los artículos de bodega", listInventario({ limit: 500, activo: true }), {
      data: [] as Awaited<ReturnType<typeof listInventario>>["data"],
    }),
    getTipoCambioOficial().catch(() => null),
    degradado.opcional(
      "los gastos de compras",
      listGastos({ solo_compras: true, limit: TOPE_GASTOS_DE_COMPRAS, offset: 0 }),
      { data: [] as Gasto[], count: 0 },
    ),
    // REFACCIONES FUERA DE GASTOS (6-nov-2026, invariante 123 del API): las
    // capturadas como gasto sin compra, para convertirlas aquí. Degrada con
    // aviso; las salidas de bodega se descartan en el panel.
    degradado.opcional(
      "las refacciones por convertir",
      listGastos({
        categoria: "REFACCION",
        sin_compras: true,
        limit: TOPE_REFACCIONES_POR_CONVERTIR,
        offset: 0,
      }),
      { data: [] as Gasto[], count: 0 },
    ),
  ]);
  const gastosCompras = gastosComprasRes.data;
  const refaccionesSueltas = refaccionesRes.data.filter(esRefaccionPorConvertir);
  const avisoTope = avisoTopeGastosDeCompras(gastosCompras.length, gastosComprasRes.count);
  const providers = providersRes.data.map((p) => ({ id: p.id, nombre: p.nombre }));
  const items = itemsRes.data.map((i) => ({ id: i.id, nombre: i.nombre, numero_parte: i.numero_parte ?? null }));
  const conteos = contarPestanasCompras(comprasRes.data);
  const compras = filtrarComprasPorPestana(comprasRes.data, filtro);

  return (
    <div className="space-y-4" data-pantalla-tienda="compras">
      {/* PANTALLA PROPIA (6-nov-2026, pedido del dueño: «separar en dos
          pantallas el inventario y las compras o gastos de la tienda»): entra
          desde el menú; el inventario (existencias y salidas) es la otra. */}
      <div className="flex items-center justify-between gap-x-4 gap-y-2 flex-wrap">
        <div className="min-w-0">
          {/* Cabecera COMPACTA (10-dic-2026): el marco de Air Shop ya dice el
              nombre del módulo; aquí la pantalla, con la misma palabra del
              menú, y la ayuda en letra chica para dejarle el alto a la tabla. */}
          <h1 className="text-xl font-semibold tracking-tight">Compras</h1>
          <p className="max-w-4xl text-xs text-muted-foreground" data-ayuda-pantalla>
            {AYUDA_PANTALLA_COMPRAS_TIENDA}{" "}
            <Link
              href="/admin/inventory"
              prefetch={false}
              className="underline underline-offset-2 hover:text-foreground"
              data-enlace-inventario
            >
              Ir al inventario ›
            </Link>
          </p>
          <p className="max-w-4xl text-xs text-muted-foreground/80" data-ayuda-flujo>
            {AYUDA_FLUJO_COMPRAS}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* «Compra directa» (6-nov-2026): lo que se compró y pagó directo, en
              un paso (compra + gasto; la entrada a bodega si se marca). Es el
              botón principal de la pantalla. */}
          <CompraRegistrarDialog modo="directa" providers={providers} items={items} tcOficialHoy={tcOficialHoy} />
          <CompraRegistrarDialog providers={providers} items={items} tcOficialHoy={tcOficialHoy} />
          <ImportCompraButton providers={providers} />
        </div>
      </div>

      <AvisoDegradado faltantes={degradado.faltantes} />

      <div className="space-y-1">
        <div className="flex gap-2 flex-wrap items-center" role="tablist" aria-label="Pestañas de compras">
          {ORDEN_PESTANAS_COMPRAS.map((key) => (
            <Link
              key={key}
              href={hrefPestanaCompras(key)}
              role="tab"
              aria-selected={filtro === key}
              title={AYUDA_PESTANA_COMPRAS[key]}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                filtro === key ? "bg-brand-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {PESTANAS_COMPRAS[key]}
              {key !== "todas" && conteos[key] > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs",
                    filtro === key ? "bg-white/20" : key === "completas" ? "bg-emerald-500/20 text-emerald-600" : "bg-amber-500/20 text-amber-600",
                  )}
                >
                  {conteos[key]}
                </span>
              )}
            </Link>
          ))}
        </div>
        <p className="text-xs text-muted-foreground" data-ayuda-pestana>
          {AYUDA_PESTANA_COMPRAS[filtro]}
        </p>
      </div>

      {compras.length === 0 ? (
        <EmptyState
          icon={ShoppingCartIcon}
          title={VACIO_PESTANA_COMPRAS[filtro].titulo}
          description={VACIO_PESTANA_COMPRAS[filtro].descripcion}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <ComprasTable compras={compras} />
          </CardContent>
        </Card>
      )}

      {/* REFACCIONES FUERA DE GASTOS (6-nov-2026, pedido de Pablo): las que se
          capturaron como gasto antes de la tienda, con «Convertir en compra». */}
      <Card id="refacciones-por-convertir" data-refacciones-por-convertir={refaccionesSueltas.length}>
        <CardHeader>
          <CardTitle>{TITULO_REFACCIONES_POR_CONVERTIR}</CardTitle>
          <CardDescription>{DESCRIPCION_REFACCIONES_POR_CONVERTIR}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {refaccionesSueltas.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{VACIO_REFACCIONES_POR_CONVERTIR}</p>
          ) : (
            <RefaccionesPorConvertirTable gastos={refaccionesSueltas} />
          )}
        </CardContent>
      </Card>

      {/* COMPRAS FUERA DE GASTOS (6-nov-2026): los pagos de las compras, aquí. */}
      <Card id="gastos-de-compras" data-gastos-de-compras>
        <CardHeader>
          <CardTitle>{TITULO_GASTOS_DE_COMPRAS}</CardTitle>
          <CardDescription>{DESCRIPCION_GASTOS_DE_COMPRAS}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {gastosCompras.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{VACIO_GASTOS_DE_COMPRAS}</p>
          ) : (
            <>
              <ComprasGastosTable gastos={gastosCompras} />
              {avisoTope && <p className="px-6 py-3 text-xs text-muted-foreground">{avisoTope}</p>}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
