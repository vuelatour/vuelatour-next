"use client";

import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { montoCaja } from "@/lib/admin/caja-chica-madre";
import {
  ETIQUETA_USUARIO_BAJA,
  TEXTO_SIN_CERRADAS,
  estaDadoDeBaja,
  textoCierre,
} from "@/lib/admin/caja-chica-fondo";
import type { CajaFondo } from "@/types/caja-chica";
import { ReabrirCajaButton } from "./reabrir-caja-button";

/**
 * Cajas CERRADAS (23-dic-2026): quién, con qué fondo, qué saldo quedó en su
 * libro, cuándo y quién la cerró, y «Reabrir caja». La fila abre el detalle
 * (historial completo y su Excel «Por reponer» siguen disponibles).
 */
export function CajasCerradasTable({
  fondos,
  puedeGestionar,
}: {
  fondos: CajaFondo[];
  /** Dirección / Administración / Facturación: quienes pueden reabrir. */
  puedeGestionar: boolean;
}) {
  if (fondos.length === 0) {
    return <p className="p-6 text-center text-sm text-muted-foreground">{TEXTO_SIN_CERRADAS}</p>;
  }

  const columns: Array<DataTableColumn<CajaFondo>> = [
    {
      key: "persona",
      header: "Persona",
      cellClassName: "font-medium",
      cell: (f) => (
        <div className="min-w-0">
          <p>{f.usuario?.nombre ?? "—"}</p>
          {estaDadoDeBaja(f.usuario) && (
            <p className="text-[11px] font-normal text-muted-foreground">{ETIQUETA_USUARIO_BAJA}</p>
          )}
        </div>
      ),
    },
    {
      key: "moneda",
      header: "Moneda",
      cellClassName: "text-muted-foreground",
      cell: (f) => f.moneda,
    },
    {
      key: "fondo",
      header: "Fondo que tenía",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      cell: (f) =>
        f.monto_fondo != null ? (
          montoCaja(Number(f.monto_fondo), f.moneda)
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "saldo",
      header: "Saldo en su libro",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums font-medium",
      cell: (f) => {
        const saldo = Number(f.saldo) || 0;
        // Caja normal: saldo > 0 = efectivo que la persona conserva (cerrada
        // con «todavía no lo devuelve»). Acumulada: el número es lo por
        // reponer. Negativo: se le debe.
        const pendiente = saldo > 0;
        return (
          <span
            className={
              saldo < 0
                ? "text-destructive"
                : pendiente
                  ? "text-amber-600 dark:text-amber-400"
                  : undefined
            }
          >
            {montoCaja(saldo, f.moneda)}
            {pendiente && (
              <span className="ml-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                {f.es_acumulada ? "por reponer" : "sin devolver"}
              </span>
            )}
          </span>
        );
      },
    },
    {
      key: "cierre",
      header: "Cierre",
      cellClassName: "text-muted-foreground",
      cell: (f) => (
        <div className="min-w-0">
          <p>{textoCierre(f.cierre)}</p>
          {f.cierre?.notas && <p className="text-[11px]">{f.cierre.notas}</p>}
        </div>
      ),
    },
    ...(puedeGestionar
      ? [
          {
            key: "acciones",
            header: "",
            // La celda del botón no debe navegar al detalle.
            noLink: true,
            cellClassName: "text-right whitespace-nowrap",
            // Reabrir es mover la caja: no se ofrece en la que quien mira solo
            // consulta (`caja_solo_consulta` del API, 30-dic-2026).
            cell: (f: CajaFondo) =>
              f.caja_solo_consulta === true ? null : (
                <ReabrirCajaButton
                  fondoId={f.id}
                  persona={f.usuario?.nombre ?? "esta persona"}
                  moneda={f.moneda}
                  montoFondo={f.monto_fondo}
                  usuarioDadoDeBaja={estaDadoDeBaja(f.usuario)}
                />
              ),
          } satisfies DataTableColumn<CajaFondo>,
        ]
      : []),
  ];

  return (
    <DataTable
      columns={columns}
      rows={fondos}
      rowKey={(f) => f.id}
      rowHref={(f) => `/admin/caja-chica/${f.id}`}
    />
  );
}
