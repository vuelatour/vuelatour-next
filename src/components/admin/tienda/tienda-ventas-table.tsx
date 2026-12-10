"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { fmtDateOnly } from "@/lib/datetime";
import { RUTA_TIENDA } from "@/lib/admin/tienda";
import {
  SIN_DATO,
  enPesosVenta,
  montoVenta,
  textoBusquedaVenta,
  textoCantidadVenta,
} from "@/lib/admin/tienda-dinero";
import type { TiendaVentaFila } from "@/types/inventory";

const columnas: Array<DataTableColumn<TiendaVentaFila>> = [
  {
    key: "fecha",
    header: "Fecha",
    cellClassName: "whitespace-nowrap",
    cell: (v) => fmtDateOnly(v.fecha),
  },
  {
    key: "avion",
    header: "Avión",
    cellClassName: "font-mono",
    cell: (v) => v.matricula ?? <span className="text-muted-foreground">{SIN_DATO}</span>,
  },
  {
    key: "producto",
    header: "Producto",
    cell: (v) => (
      <>
        {v.item_id ? (
          <Link
            href={`${RUTA_TIENDA}/${v.item_id}`}
            prefetch={false}
            className="text-sm font-medium underline-offset-2 hover:underline"
          >
            {v.producto ?? "Producto"}
          </Link>
        ) : (
          <span className="text-sm font-medium">{v.producto ?? SIN_DATO}</span>
        )}
        {v.numero_parte && <p className="font-mono text-[11px] text-muted-foreground">{v.numero_parte}</p>}
      </>
    ),
  },
  {
    key: "cantidad",
    header: "Cantidad",
    headClassName: "text-right",
    cellClassName: "text-right",
    cell: (v) => {
      const c = textoCantidadVenta(v);
      return (
        <>
          <span className="font-mono tabular-nums">{c.cantidad}</span>
          {c.reparto && <p className="text-[11px] text-muted-foreground">{c.reparto}</p>}
        </>
      );
    },
  },
  {
    key: "monto",
    header: "Monto",
    headClassName: "text-right",
    cellClassName: "text-right font-mono tabular-nums whitespace-nowrap",
    cell: (v) => montoVenta(v),
  },
  {
    key: "pesos",
    header: "En pesos",
    headClassName: "text-right",
    cellClassName: "text-right whitespace-nowrap",
    cell: (v) => {
      const p = enPesosVenta(v);
      return (
        <>
          <span className="font-mono tabular-nums">{p.pesos}</span>
          {p.nota && <p className="text-[11px] text-muted-foreground">{p.nota}</p>}
        </>
      );
    },
  },
];

/**
 * Ventas de Air Shop (10-dic-2026): cada cargo de bodega a un avión, tal como
 * lo manda `GET /v1/inventory/tienda/ventas`. La tabla no calcula nada: los
 * textos de cada celda salen de `lib/admin/tienda-dinero.ts`.
 */
export function TiendaVentasTable({ ventas }: { ventas: TiendaVentaFila[] }) {
  return (
    <DataTable
      columns={columnas}
      rows={ventas}
      rowKey={(v) => v.gasto_id}
      searchText={textoBusquedaVenta}
      searchPlaceholder="Buscar por producto, número de parte o avión…"
      syncId="tv"
    />
  );
}
