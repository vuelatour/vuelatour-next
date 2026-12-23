"use client";

import { useState, useTransition } from "react";
import { toastMesCerradoSiAplica } from "@/components/admin/aviso-mes-cerrado";
import { toast } from "sonner";
import { EllipsisHorizontalIcon } from "@heroicons/react/24/outline";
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
import { deleteCajaMovimientoAction } from "@/app/admin/caja-chica/actions";
import {
  TEXTO_ELIMINAR_MOVIMIENTO,
  TEXTO_ELIMINAR_MOVIMIENTO_DE_FONDO,
  TEXTO_MENU_CORREGIR,
  TEXTO_MENU_CORREGIR_DE_FONDO,
} from "@/lib/admin/caja-chica-fondo";
import type { CajaMovimiento, MonedaCaja } from "@/types/caja-chica";
import { MovimientoDialog } from "./movimiento-dialog";

/**
 * Menú ⋯ de un MOVIMIENTO de caja (reposición/reintegro/ajuste): corregir
 * (fecha/monto/tipo/notas) o eliminar con confirmación. Nació del caso Mari
 * (18-ago): registró el ingreso sin la fecha real y no había NINGUNA forma
 * de corregirlo o borrarlo.
 */
export function MovimientoActions({
  movimiento,
  fondoId,
  persona,
  moneda,
  usuarios,
}: {
  movimiento: CajaMovimiento;
  fondoId: string;
  persona: string;
  moneda: MonedaCaja;
  usuarios: { id: string; nombre: string }[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  // Nació de un cambio de fondo o de un cierre (23-dic-2026): su monto y su
  // tipo no se corrigen (409 `MOVIMIENTO_DE_CAMBIO_DE_FONDO`).
  const deFondo = movimiento.cambio_fondo_id != null;

  const eliminar = () =>
    startTransition(async () => {
      const res = await deleteCajaMovimientoAction(movimiento.id, fondoId);
      if (res.ok) {
        toast.success("Movimiento eliminado");
        setDeleteOpen(false);
      } else if (toastMesCerradoSiAplica(res)) {
        // 409 `MES_CERRADO` (API 0.0.88): aviso con «Ir a Reportes».
        setDeleteOpen(false);
      } else {
        toast.error(res.error ?? "No se pudo eliminar");
      }
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <EllipsisHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Acciones del movimiento</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {/* Base UI: onClick, no onSelect (onSelect queda mudo). */}
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            {deFondo ? TEXTO_MENU_CORREGIR_DE_FONDO : TEXTO_MENU_CORREGIR}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => setDeleteOpen(true)}
          >
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <MovimientoDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        fondoId={fondoId}
        persona={persona}
        moneda={moneda}
        usuarios={usuarios}
        movimiento={movimiento}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este movimiento?</AlertDialogTitle>
            <AlertDialogDescription>
              {deFondo ? TEXTO_ELIMINAR_MOVIMIENTO_DE_FONDO : TEXTO_ELIMINAR_MOVIMIENTO}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={eliminar}
              disabled={pending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {pending ? "Eliminando…" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
