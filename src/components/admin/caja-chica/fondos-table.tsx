"use client";

import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FondoActions } from "./fondo-actions";
import { fmtDateOnly } from "@/lib/datetime";
import {
  ETIQUETA_USUARIO_BAJA,
  TITULO_BAJA_CON_CAJA_ABIERTA,
  estaDadoDeBaja,
  muestraControlesDeCaja,
} from "@/lib/admin/caja-chica-fondo";
import type { CajaFondo } from "@/types/caja-chica";

const money = (n: number, moneda: string) =>
  n.toLocaleString("es-MX", { style: "currency", currency: moneda, maximumFractionDigits: 2 });

export function FondosTable({
  fondos,
  usuarios,
  puedeGestionar = true,
  meId = null,
  rol = null,
}: {
  fondos: CajaFondo[];
  usuarios: { id: string; nombre: string }[];
  /** Quien puede cerrar una caja (espejo de GESTION del API). */
  puedeGestionar?: boolean;
  /** Quién mira (28-dic-2026): el menú ⋯ no sale a quien no mueve esa caja
   *  (`muestraControlesDeCaja`: su propia caja fondeada por otra, la caja
   *  fondeada de alguien más cuando no es quien la fondea ni Dirección, la
   *  caja de otra persona que nadie fondea (30-dic-2026, lo dice el API), o
   *  un rol sin gestión). Sin rol se ofrece, como hasta hoy. */
  meId?: string | null;
  rol?: string | null;
}) {
  const columns: Array<DataTableColumn<CajaFondo>> = [
    {
      key: "persona",
      header: "Persona",
      cellClassName: "font-medium",
      cell: (f) => {
        const origen = f.fondo_origen_id
          ? fondos.find((x) => x.id === f.fondo_origen_id)
          : null;
        return (
          <div className="min-w-0">
            <p>{f.usuario?.nombre ?? "—"}</p>
            {/* Baja con la caja abierta (23-dic-2026): se avisa aquí para
                que alguien la cierre con «Cerrar caja…». */}
            {estaDadoDeBaja(f.usuario) && (
              <p
                className="text-[11px] font-medium text-amber-600 dark:text-amber-400"
                title={TITULO_BAJA_CON_CAJA_ABIERTA}
              >
                {ETIQUETA_USUARIO_BAJA} · caja abierta
              </p>
            )}
            {f.fondo_origen_id && (
              <p className="text-[11px] font-normal text-muted-foreground">
                Se fondea desde {origen?.usuario?.nombre ?? "otra caja"}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "rol",
      header: "Rol",
      cellClassName: "text-muted-foreground",
      cell: (f) => f.usuario?.rol ?? "—",
    },
    {
      key: "moneda",
      header: "Moneda",
      cellClassName: "text-muted-foreground",
      cell: (f) => f.moneda,
    },
    {
      // Monto nominal ("su caja es de $6,000") — pedido de oficina 14-ago.
      key: "fondo_total",
      header: "Fondo total",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      cell: (f) =>
        f.monto_fondo != null ? (
          money(Number(f.monto_fondo), f.moneda)
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "saldo",
      header: "Saldo",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums font-medium",
      cell: (f) => (
        // Acumulada: el número es lo POR REPONER (crece al gastar) — ámbar
        // cuando hay deuda, nunca "rojo de sobregiro".
        <span
          className={
            f.es_acumulada
              ? f.saldo > 0
                ? "text-amber-600 dark:text-amber-400"
                : undefined
              : f.saldo < 0
                ? "text-destructive"
                : undefined
          }
        >
          {money(f.saldo, f.moneda)}
          {f.es_acumulada && (
            <span className="ml-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
              por reponer
            </span>
          )}
        </span>
      ),
    },
    {
      key: "ultima_reposicion",
      header: "Última reposición",
      cellClassName: "whitespace-nowrap text-muted-foreground",
      cell: (f) =>
        f.ultima_reposicion ? (
          <span>
            {fmtDateOnly(f.ultima_reposicion.fecha)}
            <span className="ml-1.5 tabular-nums text-foreground">
              {money(f.ultima_reposicion.monto, f.moneda)}
            </span>
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "acciones",
      header: "",
      headClassName: "w-10",
      // La celda de acciones no debe navegar al abrir el menú.
      noLink: true,
      cell: (f) =>
        muestraControlesDeCaja({ meId, rol, fondo: f }) ? (
          <FondoActions fondo={f} usuarios={usuarios} puedeCerrar={puedeGestionar} />
        ) : null,
    },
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
