"use client";

import { useState, useTransition } from "react";
import {
  EllipsisHorizontalIcon,
  PaperAirplaneIcon,
  PencilIcon,
  TrashIcon,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteItemAction } from "@/app/admin/inventory/actions";
import { ItemFormDialog } from "./item-form-dialog";
import { MovimientoDialog } from "./movimiento-dialog";
import { tieneCostoVigenteDe } from "@/lib/admin/inventario-entrada-inicial";
import { ETIQUETA_VENDER_A_AVION_MENU } from "@/lib/admin/tienda-dinero";
import { ETIQUETA_VENDER_FILA, TITULO_VENDER_FILA, TITULO_VENDER_SIN_EXISTENCIAS } from "@/lib/admin/tienda-venta";
import type { InventarioItem, InventarioUbicacion } from "@/types/inventory";

interface ItemActionsProps {
  /** Con `stock` (la lista lo trae) se dice «Hay N» y no se ofrece vender lo que no hay. */
  item: InventarioItem & { stock?: number | string | null };
  aircraft: { id: string; matricula: string; activa?: boolean }[];
  providers: { id: string; nombre: string }[];
  categorias?: string[];
  /** Catálogo de ubicaciones (formulario); null/ausente = input de texto. */
  ubicaciones?: InventarioUbicacion[] | null;
  /** ADMIN/MECANICO: agregar/administrar ubicaciones desde el formulario. */
  puedeAdministrarUbicaciones?: boolean;
  /** Margen de la tienda: textos de la salida («Vacío = último precio de compra + 25 %»). */
  margenVentaPct?: number | null;
  /** T.C. oficial de hoy: la salida se cobra en pesos (un precio en USD se sugiere convertido). */
  tcHoy?: number | null;
  /**
   * ¿Este usuario puede vender (registrar la salida)? `puedeVenderTienda` del
   * rol; false ⇒ ni el botón ni la opción del menú (terminarían en 403).
   */
  puedeVender?: boolean;
}

export function ItemActions({
  item,
  aircraft,
  providers,
  categorias,
  ubicaciones,
  puedeAdministrarUbicaciones = false,
  margenVentaPct,
  tcHoy = null,
  puedeVender = true,
}: ItemActionsProps) {
  const [openEdit, setOpenEdit] = useState(false);
  const [openSalida, setOpenSalida] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteItemAction(item.id);
      if (result.ok) {
        toast.success("Ítem marcado como inactivo");
        setOpenDelete(false);
      } else {
        toast.error(result.error ?? "Error al eliminar");
      }
    });
  };

  // Existencias: null = no se sabe (la fila no las trae) ⇒ se ofrece vender
  // y el API decide, como siempre.
  const existencia = item.stock != null && Number.isFinite(Number(item.stock)) ? Number(item.stock) : null;
  const sinExistencias = existencia != null && !(existencia > 0);

  return (
    <div className="flex items-center justify-end gap-1">
      {/* La venta A LA VISTA (10-dic-2026): antes solo vivía dentro del menú ⋯. */}
      {item.activo && puedeVender && (
        <button
          type="button"
          onClick={() => setOpenSalida(true)}
          disabled={sinExistencias}
          title={sinExistencias ? TITULO_VENDER_SIN_EXISTENCIAS : TITULO_VENDER_FILA}
          data-vender-fila
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-brand-500/50 px-2.5 text-xs font-medium text-brand-600 dark:text-brand-300 transition-colors outline-none hover:bg-brand-600 hover:text-white focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:border-border disabled:text-muted-foreground disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
        >
          <PaperAirplaneIcon className="h-3.5 w-3.5" aria-hidden />
          {ETIQUETA_VENDER_FILA}
        </button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <EllipsisHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Acciones</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {item.activo && puedeVender && (
            <DropdownMenuItem onClick={() => setOpenSalida(true)} className="cursor-pointer gap-2">
              <PaperAirplaneIcon className="h-4 w-4" />
              {ETIQUETA_VENDER_A_AVION_MENU}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setOpenEdit(true)} className="cursor-pointer gap-2">
            <PencilIcon className="h-4 w-4" />
            Editar
          </DropdownMenuItem>
          {item.activo && (
            <DropdownMenuItem
              onClick={() => setOpenDelete(true)}
              className="cursor-pointer gap-2 text-destructive focus:text-destructive"
            >
              <TrashIcon className="h-4 w-4" />
              Desactivar
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ItemFormDialog
        open={openEdit}
        onOpenChange={setOpenEdit}
        initialItem={item}
        categorias={categorias}
        ubicaciones={ubicaciones}
        puedeAdministrarUbicaciones={puedeAdministrarUbicaciones}
        margenVentaPct={margenVentaPct}
      />

      <MovimientoDialog
        open={openSalida}
        onOpenChange={setOpenSalida}
        itemId={item.id}
        itemNombre={item.nombre}
        unidad={item.unidad}
        precioVenta={item.precio_venta != null ? Number(item.precio_venta) : null}
        precioVentaMoneda={item.precio_venta_moneda}
        empaques={item.empaques ?? []}
        aircraft={aircraft}
        providers={providers}
        margenVentaPct={margenVentaPct}
        initialTipo="SALIDA"
        // La cara simple de la venta: ¿a qué avión?, cantidad y precio.
        modo="venta"
        existencia={existencia}
        tieneCostoVigente={tieneCostoVigenteDe(item)}
        tcHoy={tcHoy}
      />

      <AlertDialog open={openDelete} onOpenChange={setOpenDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar {item.nombre}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se marca como inactivo y deja de aparecer en el catálogo. El cardex histórico queda
              intacto.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? "Desactivando…" : "Desactivar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
