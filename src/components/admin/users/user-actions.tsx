"use client";

import { useState, useTransition } from "react";
import {
  BanknotesIcon,
  EllipsisHorizontalIcon,
  EnvelopeIcon,
  KeyIcon,
  NoSymbolIcon,
  PencilIcon,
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
import {
  deactivateUserAction,
  resendInvitationAction,
} from "@/app/admin/users/actions";
import { UserFormDialog } from "./user-form-dialog";
import { CajaVinculoDialog } from "./caja-vinculo-dialog";
import { avisarCajaAbiertaSiAplica } from "./aviso-caja-abierta";
import { ResetPasswordDialog } from "./reset-password-dialog";
import type { User } from "@/types/users";
import type { Rol } from "@/types/me";
import { TEXTO_USUARIO_SOLO_DIRECCION, puedeEditarUsuario } from "@/lib/admin/roles";

export function UserActions({
  user,
  isSelf,
  rolActor,
}: {
  user: User;
  isSelf: boolean;
  /** Rol de quien mira (invariante 122): Administración no toca a Dirección. */
  rolActor?: Rol | null;
}) {
  const [openEdit, setOpenEdit] = useState(false);
  const [openCaja, setOpenCaja] = useState(false);
  const [openReset, setOpenReset] = useState(false);
  const [openDeactivate, setOpenDeactivate] = useState(false);
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();

  const handleResend = () => {
    startResend(async () => {
      const result = await resendInvitationAction(user.id);
      if (result.ok && result.data?.sent) {
        toast.success(`Invitación reenviada a ${result.data.email}`);
      } else if (result.ok && !result.data?.sent) {
        toast.warning(
          "No se envió: el correo (Resend) no está configurado en el servidor.",
        );
      } else {
        toast.error(result.error ?? "No se pudo reenviar la invitación");
      }
    });
  };

  const handleDeactivate = () => {
    startTransition(async () => {
      const result = await deactivateUserAction(user.id);
      if (result.ok) {
        toast.success("Usuario desactivado");
        // Baja con la caja chica abierta: se avisa para que la cierren.
        avisarCajaAbiertaSiAplica(user.nombre, result.data);
        setOpenDeactivate(false);
      } else {
        toast.error(result.error ?? "Error al desactivar");
      }
    });
  };

  // SOLO DIRECCIÓN EDITA A DIRECCIÓN (invariante 122 del API): a Administración
  // ni se le abre el menú (cada acción respondería 403).
  if (!puedeEditarUsuario(rolActor, user.rol)) {
    return (
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/50 cursor-not-allowed"
        title={TEXTO_USUARIO_SOLO_DIRECCION}
        data-solo-direccion
      >
        <EllipsisHorizontalIcon className="h-4 w-4" />
      </span>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <EllipsisHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Acciones</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setOpenEdit(true)} className="gap-2">
            <PencilIcon className="h-4 w-4" />
            Editar
          </DropdownMenuItem>
          {/* Cajas vinculadas (20-ago): la caja de esta persona se fondea
              desde la caja madre elegida — las reposiciones se descuentan
              solas de la madre. */}
          <DropdownMenuItem onClick={() => setOpenCaja(true)} className="gap-2">
            <BanknotesIcon className="h-4 w-4" />
            Caja chica: fondear desde…
          </DropdownMenuItem>
          {/* Externos (doc 3.7): sin acceso — ni contraseña ni invitación. */}
          {!user.es_piloto_externo && (
            <DropdownMenuItem onClick={() => setOpenReset(true)} className="gap-2">
              <KeyIcon className="h-4 w-4" />
              {user.supabase_auth_id ? "Restablecer contraseña" : "Crear contraseña"}
            </DropdownMenuItem>
          )}
          {user.estado !== "INACTIVO" && !user.es_piloto_externo && (
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                handleResend();
              }}
              disabled={resending}
              className="gap-2"
            >
              <EnvelopeIcon className="h-4 w-4" />
              {resending ? "Enviando…" : "Reenviar invitación"}
            </DropdownMenuItem>
          )}
          {user.estado === "ACTIVO" && !isSelf && (
            <DropdownMenuItem
              onClick={() => setOpenDeactivate(true)}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <NoSymbolIcon className="h-4 w-4" />
              Desactivar
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <UserFormDialog open={openEdit} onOpenChange={setOpenEdit} user={user} rolActor={rolActor} />
      <CajaVinculoDialog open={openCaja} onOpenChange={setOpenCaja} user={user} />
      <ResetPasswordDialog open={openReset} onOpenChange={setOpenReset} user={user} />

      <AlertDialog open={openDeactivate} onOpenChange={setOpenDeactivate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar a {user.nombre}?</AlertDialogTitle>
            <AlertDialogDescription>
              El usuario quedará en estado INACTIVO y no podrá acceder al sistema. Puede
              reactivarlo después editándolo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeactivate();
              }}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? "Desactivando…" : "Desactivar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
