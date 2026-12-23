"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LockOpenIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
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
import { reabrirFondoAction } from "@/app/admin/caja-chica/actions";
import {
  BOTON_CONFIRMAR_REABRIR,
  BOTON_REABRIR_CAJA,
  ETIQUETA_USUARIO_BAJA,
  TITULO_BAJA_NO_REABRE,
  textoConfirmarReabrir,
  tituloConfirmarReabrir,
} from "@/lib/admin/caja-chica-fondo";
import type { MonedaCaja } from "@/types/caja-chica";

/**
 * «Reabrir caja» de una caja CERRADA, con confirmación. Si su dueño está dado
 * de baja no se ofrece el botón: el API lo rechaza (409
 * `USUARIO_DADO_DE_BAJA`) y aquí se dice qué hacer primero (reactivarlo en
 * Usuarios) en vez de mandarlo a un error.
 */
export function ReabrirCajaButton({
  fondoId,
  persona,
  moneda,
  montoFondo,
  usuarioDadoDeBaja,
  size = "sm",
}: {
  fondoId: string;
  persona: string;
  moneda: MonedaCaja;
  montoFondo: number | string | null | undefined;
  usuarioDadoDeBaja: boolean;
  size?: "sm" | "default";
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (usuarioDadoDeBaja) {
    return (
      <span className="text-xs text-muted-foreground" title={TITULO_BAJA_NO_REABRE}>
        {ETIQUETA_USUARIO_BAJA}
      </span>
    );
  }

  const reabrir = () =>
    startTransition(async () => {
      const res = await reabrirFondoAction(fondoId);
      if (res.ok) {
        toast.success(`Caja de ${persona} reabierta`);
        setOpen(false);
      } else {
        // El motivo lo redacta el API (usuario dado de baja, caja que la
        // fondea cerrada, ya estaba abierta…).
        toast.error(res.error ?? "No se pudo reabrir la caja");
        setOpen(false);
      }
    });

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={() => setOpen(true)}>
        <LockOpenIcon className="h-4 w-4" />
        {BOTON_REABRIR_CAJA}
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tituloConfirmarReabrir(persona)}</AlertDialogTitle>
            <AlertDialogDescription>
              {textoConfirmarReabrir(montoFondo, moneda)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={reabrir} disabled={pending}>
              {pending ? "Reabriendo…" : BOTON_CONFIRMAR_REABRIR}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
