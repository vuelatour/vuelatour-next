"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUturnLeftIcon,
  EllipsisHorizontalIcon,
  PencilIcon,
  ShoppingCartIcon,
} from "@heroicons/react/24/outline";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { BancoBadge } from "@/components/admin/expenses/banco-badge";
import { createCompraAction } from "@/app/admin/inventory/compras/actions";
import { regresarGastoAVuelatourAction } from "@/app/admin/inventory/gastos/actions";
import { fmtDateOnly } from "@/lib/datetime";
import { fmtMonto } from "@/lib/format";
import { medioPagoLabel } from "@/lib/admin/medios-pago";
import { hrefCompraDeGasto, hrefGastoEnfocado } from "@/lib/admin/gasto-enfocado";
import {
  ETIQUETA_VER_EDITAR_GASTO,
  TEXTO_CONVERTIR_FALLO,
  TITULO_VER_EDITAR_GASTO,
  textoCompraCreadaDesdeGasto,
} from "@/lib/admin/compras-estado";
import {
  BOTON_CONFIRMAR_REGRESAR,
  CLASES_GASTO_TIENDA,
  ETIQUETA_REGISTRAR_COMO_COMPRA,
  ETIQUETA_REGRESAR_A_VUELATOUR,
  ETIQUETA_VER_COMPRA,
  TEXTO_REGRESANDO,
  TEXTO_REGRESAR_FALLO,
  TITULO_REGISTRAR_COMO_COMPRA,
  TITULO_REGRESAR_A_VUELATOUR,
  TOAST_REGRESADO_A_VUELATOUR,
  TOAST_REGRESADO_CAMBIA_CATEGORIA,
  categoriaTiendaLabel,
  claseGastoTienda,
  conceptoGastoTienda,
  puedeRegresarAVuelatour,
  regresoPideCategoria,
  textoBusquedaGastoTienda,
  textoRegresarAVuelatour,
} from "@/lib/admin/tienda-gastos";
import type { Gasto } from "@/types/expenses";

/** Lo que la tabla necesita de cada gasto (la página manda solo esto). */
export type FilaGastoTienda = Pick<
  Gasto,
  | "id"
  | "fecha_gasto"
  | "categoria"
  | "monto"
  | "moneda"
  | "medio_pago"
  | "compra_id"
  | "compra"
  | "proveedor"
  | "notas"
  | "lugar"
  | "conciliado"
  | "monto_vinculado"
  | "faltante"
  | "foto_url"
>;

/** El tipo del gasto: lo que decide si resta al resultado de la tienda. */
function TipoBadge({ g }: { g: FilaGastoTienda }) {
  const info = CLASES_GASTO_TIENDA[claseGastoTienda(g)];
  return (
    <Badge variant="outline" className={info.cls} title={info.ayuda} data-clase-gasto={claseGastoTienda(g)}>
      {info.etiqueta}
    </Badge>
  );
}

/** Acciones de un renglón: su compra, registrarlo como compra, ver/editar y regresarlo. */
function AccionesGastoTienda({ g }: { g: FilaGastoTienda }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmarRegreso, setConfirmarRegreso] = useState(false);
  const clase = claseGastoTienda(g);

  /** «Registrar como compra»: el mismo camino de «Gastos de la tienda por convertir». */
  const registrarComoCompra = () => {
    startTransition(async () => {
      const r = await createCompraAction({ gasto_mercancia_id: g.id });
      if (r.ok && r.data) {
        toast.success(textoCompraCreadaDesdeGasto(r.data.folio));
        router.push(hrefCompraDeGasto(r.data.id));
        return;
      }
      toast.error(r.error ?? TEXTO_CONVERTIR_FALLO);
    });
  };

  const regresar = () => {
    startTransition(async () => {
      const r = await regresarGastoAVuelatourAction(g.id);
      setConfirmarRegreso(false);
      if (!r.ok) {
        // El mensaje del API ya dice qué hacer (p. ej. «primero quítalo de la compra»).
        toast.error(r.error ?? TEXTO_REGRESAR_FALLO);
        return;
      }
      if (regresoPideCategoria(g)) {
        // «Refacción» no se lista en Gastos de VuelaTour: se abre enfocado para cambiársela.
        toast.success(TOAST_REGRESADO_A_VUELATOUR, { description: TOAST_REGRESADO_CAMBIA_CATEGORIA, duration: 10000 });
        router.push(hrefGastoEnfocado(g));
      } else {
        toast.success(TOAST_REGRESADO_A_VUELATOUR);
      }
    });
  };

  return (
    <div className="flex items-center justify-end gap-2">
      {clase === "COMPRA" && g.compra_id && (
        <Link
          href={hrefCompraDeGasto(g.compra_id)}
          prefetch={false}
          className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          data-ver-compra={g.id}
        >
          {ETIQUETA_VER_COMPRA}
        </Link>
      )}
      {clase === "MERCANCIA_POR_REGISTRAR" && (
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          title={TITULO_REGISTRAR_COMO_COMPRA}
          disabled={pending}
          onClick={registrarComoCompra}
          data-registrar-como-compra={g.id}
        >
          <ShoppingCartIcon className="h-4 w-4" />
          {pending ? "Creando…" : ETIQUETA_REGISTRAR_COMO_COMPRA}
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <EllipsisHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Acciones del gasto</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => router.push(hrefGastoEnfocado(g))}
            className="cursor-pointer gap-2"
            title={TITULO_VER_EDITAR_GASTO}
          >
            <PencilIcon className="h-4 w-4" />
            {ETIQUETA_VER_EDITAR_GASTO}
          </DropdownMenuItem>
          {/* El pago de una compra no regresa: se quita desde su compra. */}
          {puedeRegresarAVuelatour(g) && (
            <DropdownMenuItem
              onClick={() => setConfirmarRegreso(true)}
              className="cursor-pointer gap-2"
              data-regresar-a-vuelatour={g.id}
            >
              <ArrowUturnLeftIcon className="h-4 w-4" />
              {ETIQUETA_REGRESAR_A_VUELATOUR}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Cambia de quién es el dinero ⇒ confirmación (regla permanente). */}
      <AlertDialog open={confirmarRegreso} onOpenChange={(o) => !pending && setConfirmarRegreso(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{TITULO_REGRESAR_A_VUELATOUR}</AlertDialogTitle>
            <AlertDialogDescription render={<div />} className="space-y-2">
              <p className="font-medium text-foreground">
                {conceptoGastoTienda(g)} · {fmtMonto(g.monto, g.moneda)} · {fmtDateOnly(g.fecha_gasto)}
              </p>
              {textoRegresarAVuelatour(g).map((t) => (
                <p key={t}>{t}</p>
              ))}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                regresar();
              }}
            >
              {pending ? TEXTO_REGRESANDO : BOTON_CONFIRMAR_REGRESAR}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const columnas: Array<DataTableColumn<FilaGastoTienda>> = [
  {
    key: "fecha",
    header: "Fecha",
    cellClassName: "whitespace-nowrap",
    cell: (g) => fmtDateOnly(g.fecha_gasto),
  },
  {
    key: "tipo",
    header: "Tipo",
    cell: (g) => (
      <>
        <TipoBadge g={g} />
        {g.compra_id && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            <Link href={hrefCompraDeGasto(g.compra_id)} prefetch={false} className="font-mono hover:underline">
              Compra #{g.compra?.folio ?? "?"}
            </Link>
          </p>
        )}
      </>
    ),
    noLink: true,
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
          {[categoriaTiendaLabel(g.categoria), g.proveedor?.nombre ?? g.compra?.proveedor?.nombre]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </>
    ),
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
    header: "Medio",
    cellClassName: "whitespace-nowrap",
    cell: (g) => medioPagoLabel(g.medio_pago),
  },
  {
    key: "banco",
    header: "Banco",
    cell: (g) => <BancoBadge gasto={g} />,
  },
  {
    key: "comprobante",
    header: "Comprobante",
    cell: (g) => (g.foto_url ? "Sí" : <span className="text-muted-foreground">—</span>),
  },
  {
    key: "acciones",
    header: <span className="sr-only">Acciones</span>,
    headClassName: "text-right",
    cellClassName: "text-right",
    cell: (g) => <AccionesGastoTienda g={g} />,
    noLink: true,
  },
];

/**
 * Gastos de Air Shop (10-dic-2026, API 0.0.159): lo que manda `GET
 * /v1/expenses?unidad=TIENDA`, con su etiqueta por tipo (pago de compra /
 * mercancía por registrar / gasto de la tienda), el acceso a su compra o a
 * registrarlo como compra y «Regresar a VuelaTour» (con confirmación; no se
 * ofrece en los pagos de compras). No suma dinero: los totales están en
 * Balance.
 */
export function TiendaGastosTable({ gastos }: { gastos: FilaGastoTienda[] }) {
  return (
    <DataTable
      columns={columnas}
      rows={gastos}
      rowKey={(g) => g.id}
      searchText={textoBusquedaGastoTienda}
      searchPlaceholder="Buscar por concepto, proveedor, compra o tipo…"
      syncId="tg"
    />
  );
}
