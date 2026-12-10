"use client";

import Link from "next/link";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { BancoBadge } from "@/components/admin/expenses/banco-badge";
import { fmtDateOnly } from "@/lib/datetime";
import { fmtMonto } from "@/lib/format";
import { estadoBancoGasto } from "@/lib/admin/conciliacion-estado";
import { hrefBuscarCargoEnConciliacion } from "@/lib/admin/gasto-banco";
import { hrefCompraDeGasto } from "@/lib/admin/gasto-enfocado";
import { medioPagoLabel } from "@/lib/admin/medios-pago";
import {
  ETIQUETA_BUSCAR_SU_CARGO,
  conceptoGastoTienda,
  etiquetaClaseGastoTienda,
  textoBusquedaGastoTienda,
} from "@/lib/admin/tienda-gastos";
import type { Gasto } from "@/types/expenses";

/** Lo que la tabla necesita de cada pago (la página manda solo esto). */
export type FilaBancoTienda = Pick<
  Gasto,
  | "id"
  | "fecha_gasto"
  | "categoria"
  | "monto"
  | "moneda"
  | "medio_pago"
  | "tarjeta_terminacion"
  | "cuenta"
  | "compra_id"
  | "compra"
  | "proveedor"
  | "notas"
  | "lugar"
  | "conciliado"
  | "monto_vinculado"
  | "faltante"
>;

function columnas(puedeConciliar: boolean): Array<DataTableColumn<FilaBancoTienda>> {
  const cols: Array<DataTableColumn<FilaBancoTienda>> = [
    {
      key: "fecha",
      header: "Fecha",
      cellClassName: "whitespace-nowrap",
      cell: (g) => fmtDateOnly(g.fecha_gasto),
    },
    {
      key: "concepto",
      header: "Qué se pagó",
      cellClassName: "max-w-[26rem]",
      cell: (g) => (
        <>
          <p className="truncate text-sm" title={g.notas ?? undefined}>
            {conceptoGastoTienda(g)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {etiquetaClaseGastoTienda(g)}
            {g.compra_id && (
              <>
                {" · "}
                <Link href={hrefCompraDeGasto(g.compra_id)} prefetch={false} className="font-mono hover:underline">
                  Compra #{g.compra?.folio ?? "?"}
                </Link>
              </>
            )}
          </p>
        </>
      ),
      noLink: true,
    },
    {
      key: "monto",
      header: "Monto",
      headClassName: "text-right",
      cellClassName: "text-right font-mono tabular-nums whitespace-nowrap",
      cell: (g) => fmtMonto(g.monto, g.moneda),
    },
    {
      key: "medio",
      header: "Cómo se pagó",
      cell: (g) => (
        <>
          <span className="whitespace-nowrap">{medioPagoLabel(g.medio_pago)}</span>
          {(g.tarjeta_terminacion || g.cuenta?.alias) && (
            <p className="text-[11px] text-muted-foreground">
              {g.tarjeta_terminacion ? `**** ${g.tarjeta_terminacion}` : g.cuenta?.alias}
            </p>
          )}
        </>
      ),
    },
    {
      key: "banco",
      header: "Estado de cuenta",
      cell: (g) => <BancoBadge gasto={g} />,
    },
  ];
  if (puedeConciliar) {
    cols.push({
      key: "accion",
      header: <span className="sr-only">Acción</span>,
      headClassName: "text-right",
      cellClassName: "text-right",
      noLink: true,
      cell: (g) =>
        estadoBancoGasto(g).value === "CONCILIADO" ? null : (
          <Link
            href={hrefBuscarCargoEnConciliacion(g, { faltante: g.faltante ?? null })}
            prefetch={false}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            data-buscar-cargo={g.id}
          >
            <MagnifyingGlassIcon className="h-3.5 w-3.5" />
            {ETIQUETA_BUSCAR_SU_CARGO}
          </Link>
        ),
    });
  }
  return cols;
}

/**
 * Bancos de Air Shop (10-dic-2026): los gastos de la tienda pagados por banco
 * y su estado contra el estado de cuenta — el MISMO badge de la columna
 * «Banco» de Gastos (`BancoBadge` / `conciliacion-estado.ts`). El cruce se
 * hace en Conciliación (las cuentas son de VuelaTour): «Buscar su cargo»
 * lleva ahí, solo para quien puede abrirla.
 */
export function TiendaBancosTable({
  gastos,
  puedeConciliar,
}: {
  gastos: FilaBancoTienda[];
  puedeConciliar: boolean;
}) {
  return (
    <DataTable
      columns={columnas(puedeConciliar)}
      rows={gastos}
      rowKey={(g) => g.id}
      searchText={textoBusquedaGastoTienda}
      searchPlaceholder="Buscar por concepto, proveedor o compra…"
      syncId="tb"
    />
  );
}
