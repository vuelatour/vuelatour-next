"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CheckCircleIcon,
  NoSymbolIcon,
  PauseCircleIcon,
} from "@heroicons/react/24/outline";
import { setPilotAccessAction } from "@/app/admin/pilots/actions";
import { avisarCajaAbiertaSiAplica } from "@/components/admin/users/aviso-caja-abierta";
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
import type { EstadoUsuario } from "@/types/me";

interface Props {
  id: string;
  estado: EstadoUsuario;
  size?: "sm" | "default";
  /**
   * `false` ⇒ solo el estado, SIN botón (2-oct-2026): cambiar el acceso es de
   * ADMIN (`puedeCambiarAccesoPiloto`) y a la coordinación el API le responde
   * 403. Default `true` (como antes).
   */
  puedeCambiar?: boolean;
}

const LABELS: Record<EstadoUsuario, { text: string; icon: typeof CheckCircleIcon; cls: string }> = {
  ACTIVO: {
    text: "Activo",
    icon: CheckCircleIcon,
    cls: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30",
  },
  INVITADO: {
    text: "Invitado",
    icon: PauseCircleIcon,
    cls: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30",
  },
  INACTIVO: {
    text: "Bloqueado",
    icon: NoSymbolIcon,
    cls: "bg-muted text-muted-foreground border-border",
  },
};

export function AccessToggle({ id, estado, size = "default", puedeCambiar = true }: Props) {
  const [pending, startTransition] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const current = LABELS[estado];
  const Icon = current.icon;

  const toggle = (next: EstadoUsuario) => {
    startTransition(async () => {
      const res = await setPilotAccessAction(id, next);
      if (res.ok) {
        toast.success(`Acceso → ${next}`);
        // Baja con la caja chica abierta (23-dic-2026, API 0.0.162): se avisa
        // para que la cierren desde Caja chica.
        if (next === "INACTIVO") avisarCajaAbiertaSiAplica(null, res.data);
        setConfirmando(false);
      } else {
        toast.error(res.error ?? "Error al cambiar estado");
      }
    });
  };

  const isActive = estado === "ACTIVO";

  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${current.cls}`}
      >
        <Icon className="h-3.5 w-3.5" />
        {current.text}
      </span>
      {!puedeCambiar ? null : isActive ? (
        <>
          {/* Confirmación SIEMPRE antes de revocar (regla permanente del
              cliente): bloquear al piloto lo deja sin app a media operación. */}
          <Button
            size={size}
            variant="outline"
            onClick={() => setConfirmando(true)}
            disabled={pending}
          >
            Revocar acceso
          </Button>
          <AlertDialog
            open={confirmando}
            onOpenChange={(v) => !pending && setConfirmando(v)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Revocar el acceso?</AlertDialogTitle>
                <AlertDialogDescription>
                  El piloto quedará BLOQUEADO: no podrá entrar a la app ni
                  capturar tacómetros, gastos o cobros. Sus capturas encoladas
                  sin enviar podrían perderse si cierra sesión. Puedes
                  reactivarlo cuando quieras.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    toggle("INACTIVO");
                  }}
                  disabled={pending}
                >
                  {pending ? "Revocando…" : "Sí, revocar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : (
        <Button
          size={size}
          onClick={() => toggle("ACTIVO")}
          disabled={pending}
        >
          Activar acceso
        </Button>
      )}
    </div>
  );
}
