"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { ExpenseActions } from "@/components/admin/expenses/expense-actions";
import { MovimientoActions } from "./movimiento-actions";
import { DescargarReposicionIcon } from "./excel-caja-buttons";
import { GastoFondoDetalle } from "./gasto-fondo-detalle";
import { busquedaDetalleGastoFondo, type DetalleGastoFondo } from "@/lib/admin/caja-chica-gasto";
import { esReposicionDescargable } from "@/lib/admin/caja-chica-excel";
import {
  PREFIJO_REPUESTO_A,
  hrefCajaChica,
  nombreDeReferenciaFondeo,
  textoRepuestoA,
  tituloEnlaceCaja,
  type RepuestoAFila,
} from "@/lib/admin/caja-chica-madre";
import {
  CONECTOR_CAJA_DE,
  MONTO_SIN_EFECTIVO,
  TEXTO_CAJA_CERRADA_SIN_MOVIMIENTOS,
  TEXTO_MOVIMIENTO_SOLO_CONSULTA,
  TEXTO_SIN_EFECTIVO,
  TITULO_SIN_EFECTIVO,
  textoEtiquetaConCaja,
} from "@/lib/admin/caja-chica-fondo";
import type { Gasto } from "@/types/expenses";
import type { CajaMovimiento, MonedaCaja } from "@/types/caja-chica";
import type { AvionCatalogoGasto } from "@/lib/admin/combustibles";

/** Fila-viewmodel SERIALIZABLE que arma la página (server) del fondo. */
export interface MovimientoFondoRow {
  key: string;
  fechaFmt: string;
  tipoLabel: string;
  esGasto: boolean;
  descripcion: string | null;
  negativo: boolean;
  /** Monto absoluto ya formateado en la moneda del fondo. */
  montoAbsFmt: string;
  saldoFmt: string;
  /** Vuelo del gasto: el folio enlaza a su detalle (auditar el efectivo). */
  vueloId: string | null;
  vueloFolio: number | null;
  /** Gasto editable desde aquí (solo movimientos con origen "gasto"). */
  gasto: Gasto | null;
  /** Movimiento de caja corregible/eliminable (origen "caja") — caso Mari
   *  18-ago: el ingreso con fecha equivocada no tenía forma de arreglarse. */
  movimiento?: CajaMovimiento | null;
  /** URL firmada de la foto del comprobante, si tiene. */
  fotoUrl?: string;
  /**
   * Lo que el renglón dice del GASTO (15-oct-2026): categoría, avión,
   * proveedor, comprobante, la hoja del Excel del balance y los enlaces
   * «Ver en balance…» (`detalleGastoFondo`). null/ausente en los renglones
   * de caja: esos quedan como siempre.
   */
  detalleGasto?: DetalleGastoFondo | null;
  /**
   * ¿A quién se repuso? (15-oct-2026): solo en el ESPEJO de una reposición a
   * una caja hija (`repuestoADeEntrada`: `repuesto_a` del API o la
   * referencia «Fondeo a X»). El renglón dice «Reposición a la caja de X» con
   * enlace a esa caja; «Reintegro a dirección» queda como tipo secundario.
   * null/ausente ⇒ el renglón de siempre.
   */
  repuestoA?: RepuestoAFila | null;
  /**
   * Nombre del renglón TAL COMO lo redacta el API (23-dic-2026, API 0.0.162):
   * «Aumento de fondo», «Entrega del aumento de fondo», «Devolución por
   * cierre de caja»… Ya viene dentro de `tipoLabel`; aquí viaja aparte para
   * el ESPEJO en la caja que fondea: «Entrega por aumento de fondo · caja de
   * X» en vez de «Reposición a la caja de X» (no fue una reposición).
   */
  etiqueta?: string | null;
  /** Cambio del MONTO del fondo: el renglón no mueve efectivo (monto «—»). */
  sinEfectivo?: boolean;
}

export function FondoHistorialTable({
  movimientos,
  aircraft,
  providers,
  fondoId,
  persona,
  moneda,
  usuarios,
  puedeDescargarExcel = false,
  cajaCerrada = false,
  soloConsulta = false,
  textoSoloConsulta = TEXTO_MOVIMIENTO_SOLO_CONSULTA,
}: {
  movimientos: MovimientoFondoRow[];
  aircraft: AvionCatalogoGasto[];
  providers: { id: string; nombre: string }[];
  fondoId: string;
  persona: string;
  moneda: MonedaCaja;
  usuarios: { id: string; nombre: string }[];
  /** ADMIN / FACTURACION (espejo de GESTION del API): ícono del Excel en
   *  cada REPOSICIÓN (24-sep-2026). */
  puedeDescargarExcel?: boolean;
  /** Caja CERRADA (23-dic-2026): sus movimientos no se corrigen ni se
   *  eliminan (el API responde 409 `CAJA_CERRADA`); primero se reabre. */
  cajaCerrada?: boolean;
  /** Quien mira no mueve esta caja (28-dic-2026: su propia caja fondeada por
   *  otra, o un rol sin gestión): sus movimientos se ven sin menú. Los
   *  GASTOS conservan el suyo (son del módulo de Gastos). */
  soloConsulta?: boolean;
  /** Por qué no hay menú, para el lector de pantalla: cambia cuando la caja
   *  es de otra persona (`textoMovimientoSoloConsulta`, 30-dic-2026). */
  textoSoloConsulta?: string;
}) {
  // Editar/eliminar el gasto sin salir de caja chica; al cambiar el medio de
  // pago (p.ej. era tarjeta), el movimiento desaparece del fondo solo.
  const accionesDeFila = (m: MovimientoFondoRow) =>
    m.gasto ? (
      <ExpenseActions
        gasto={m.gasto}
        aircraft={aircraft}
        providers={providers}
        fotoUrl={m.fotoUrl}
      />
    ) : m.movimiento ? (
      m.movimiento.espejo_de_id ? (
        // Espejo de un fondeo automático: sigue a la reposición de la caja
        // vinculada (ahí se corrige o elimina).
        <span
          className="text-[11px] text-muted-foreground"
          title="Espejo automático: corrígelo o elimínalo desde la reposición de la caja vinculada."
        >
          espejo
        </span>
      ) : cajaCerrada ? (
        <span className="sr-only">{TEXTO_CAJA_CERRADA_SIN_MOVIMIENTOS}</span>
      ) : soloConsulta ? (
        <span className="sr-only">{textoSoloConsulta}</span>
      ) : (
        <MovimientoActions
          movimiento={m.movimiento}
          fondoId={fondoId}
          persona={persona}
          moneda={moneda}
          usuarios={usuarios}
        />
      )
    ) : null;

  const columns: Array<DataTableColumn<MovimientoFondoRow>> = [
    {
      key: "fecha",
      header: "Fecha",
      cellClassName: "whitespace-nowrap align-top",
      cell: (m) => m.fechaFmt,
    },
    {
      key: "concepto",
      header: "Concepto",
      // La descripción (desglose del gasto) ENVUELVE con sus saltos de línea
      // en vez de alargar la tabla: todo se lee sin scroll horizontal.
      cellClassName: "align-top max-w-xl",
      cell: (m) => (
        <div className="flex flex-col gap-0.5">
          {m.repuestoA && m.etiqueta ? (
            // Espejo de una ENTREGA o DEVOLUCIÓN por cambio de fondo o por
            // cierre de caja (23-dic-2026): no fue una reposición de gastos.
            <span className="inline-flex items-center gap-1.5 flex-wrap">
              <span>
                {m.etiqueta} {CONECTOR_CAJA_DE}{" "}
                {m.repuestoA.fondoId ? (
                  <Link
                    href={hrefCajaChica(m.repuestoA.fondoId)}
                    className="cursor-pointer font-medium text-brand-600 hover:underline dark:text-brand-400"
                    title={tituloEnlaceCaja(m.repuestoA.nombre)}
                  >
                    {m.repuestoA.nombre}
                  </Link>
                ) : (
                  <span className="font-medium">{m.repuestoA.nombre}</span>
                )}
              </span>
            </span>
          ) : m.repuestoA ? (
            // Espejo de una reposición a otra caja (15-oct-2026, pedido del
            // cliente: «que diga a quien le repuso en el movimiento»).
            <span className="inline-flex items-center gap-1.5 flex-wrap">
              <span>
                {PREFIJO_REPUESTO_A}{" "}
                {m.repuestoA.fondoId ? (
                  <Link
                    href={hrefCajaChica(m.repuestoA.fondoId)}
                    className="cursor-pointer font-medium text-brand-600 hover:underline dark:text-brand-400"
                    title={tituloEnlaceCaja(m.repuestoA.nombre)}
                  >
                    {m.repuestoA.nombre}
                  </Link>
                ) : (
                  <span className="font-medium">{m.repuestoA.nombre}</span>
                )}
              </span>
              <Badge variant="outline" className="text-muted-foreground">
                {m.tipoLabel}
              </Badge>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 flex-wrap">
              {m.tipoLabel}
              {m.esGasto && (
                <Badge variant="outline" className="text-muted-foreground">
                  gasto
                </Badge>
              )}
              {m.sinEfectivo && (
                <Badge
                  variant="outline"
                  className="text-muted-foreground"
                  title={TITULO_SIN_EFECTIVO}
                >
                  {TEXTO_SIN_EFECTIVO}
                </Badge>
              )}
              {m.vueloId && m.vueloFolio != null && (
                <Link
                  href={`/admin/flights/${m.vueloId}`}
                  className="cursor-pointer font-mono text-xs text-brand-600 hover:underline"
                  title="Abrir el detalle del vuelo de este gasto"
                >
                  #{m.vueloFolio}
                </Link>
              )}
            </span>
          )}
          {m.descripcion && !(m.repuestoA && nombreDeReferenciaFondeo(m.descripcion)) && (
            <span
              className={`text-xs text-muted-foreground whitespace-pre-line break-words${
                m.repuestoA ? " opacity-80" : ""
              }`}
            >
              {m.descripcion}
            </span>
          )}
          {/* Más datos del gasto y «Ver en balance…» (15-oct-2026): HERMANOS
              del <Link> del folio, nunca dentro. */}
          {m.detalleGasto && (
            <GastoFondoDetalle detalle={m.detalleGasto} gasto={m.gasto} descripcion={m.descripcion} />
          )}
        </div>
      ),
    },
    {
      key: "monto",
      header: "Monto",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums whitespace-nowrap align-top",
      cell: (m) =>
        m.sinEfectivo ? (
          <span className="text-muted-foreground" title={TITULO_SIN_EFECTIVO}>
            {MONTO_SIN_EFECTIVO}
          </span>
        ) : (
          <span className={m.negativo ? "text-destructive" : "text-emerald-600"}>
            {m.negativo ? "−" : "+"}
            {m.montoAbsFmt}
          </span>
        ),
    },
    {
      key: "saldo",
      header: "Saldo",
      headClassName: "text-right",
      cellClassName: "text-right tabular-nums whitespace-nowrap align-top text-muted-foreground",
      cell: (m) => m.saldoFmt,
    },
    {
      key: "acciones",
      header: "",
      headClassName: "w-20",
      // Las REPOSICIONES llevan además el ícono del Excel de lo que
      // repusieron (24-sep-2026, pedido del cliente).
      cell: (m) => {
        const acciones = accionesDeFila(m);
        const descarga =
          puedeDescargarExcel && m.movimiento && esReposicionDescargable(m.movimiento) ? (
            <DescargarReposicionIcon
              movimientoId={m.movimiento.id}
              persona={persona}
              fecha={m.movimiento.fecha}
            />
          ) : null;
        if (!descarga) return acciones;
        return (
          <div className="flex items-center justify-end gap-0.5">
            {descarga}
            {acciones}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={movimientos}
      rowKey={(m) => m.key}
      searchText={(m) =>
        `${m.fechaFmt} ${m.tipoLabel} ${m.descripcion ?? ""} ${
          m.vueloFolio != null ? `#${m.vueloFolio}` : ""
        } ${busquedaDetalleGastoFondo(m.detalleGasto)} ${
          m.repuestoA ? textoRepuestoA(m.repuestoA.nombre) : ""
        } ${m.repuestoA && m.etiqueta ? textoEtiquetaConCaja(m.etiqueta, m.repuestoA.nombre) : ""}`
      }
      searchPlaceholder="Buscar movimiento (concepto, categoría, matrícula, proveedor, vuelo, fecha)…"
    />
  );
}
