"use client";

import { useState } from "react";
import {
  EllipsisHorizontalIcon,
  LockClosedIcon,
  BanknotesIcon,
} from "@heroicons/react/24/outline";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TEXTO_MENU_CERRAR_CAJA,
  TITULO_MENU_CERRAR_CAJA,
} from "@/lib/admin/caja-chica-fondo";
import { MovimientoDialog } from "./movimiento-dialog";
import { CerrarCajaDialog } from "./cerrar-caja-dialog";
import type { CajaFondo } from "@/types/caja-chica";

/**
 * Menú ⋯ de una caja ABIERTA en la lista: registrar un movimiento y «Cerrar
 * caja…» (23-dic-2026). Antes había «Desactivar fondo», que escondía la caja
 * SIN confirmación y sin decir a dónde iban su fondo ni sus gastos sin
 * reponer; hoy el cierre es guiado (`CerrarCajaDialog`) y reabrir vive en
 * «Ver cajas cerradas».
 */
export function FondoActions({
  fondo,
  usuarios = [],
  puedeCerrar = true,
}: {
  fondo: CajaFondo;
  usuarios?: { id: string; nombre: string }[];
  /** Dirección / Administración / Facturación (espejo de GESTION del API). */
  puedeCerrar?: boolean;
}) {
  const [movOpen, setMovOpen] = useState(false);
  const [cerrarOpen, setCerrarOpen] = useState(false);
  const persona = fondo.usuario?.nombre ?? "—";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <EllipsisHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Acciones</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {/* Base UI: onClick, no onSelect (onSelect queda mudo). */}
          <DropdownMenuItem
            onClick={() => setMovOpen(true)}
            className="gap-2"
            title="Reponer saldo (recarga), registrar un reintegro de gastos o un ajuste del fondo."
          >
            <BanknotesIcon className="h-4 w-4" />
            Registrar movimiento
          </DropdownMenuItem>
          {puedeCerrar && fondo.activo && (
            <DropdownMenuItem
              onClick={() => setCerrarOpen(true)}
              className="gap-2 text-destructive focus:text-destructive"
              title={TITULO_MENU_CERRAR_CAJA}
            >
              <LockClosedIcon className="h-4 w-4" />
              {TEXTO_MENU_CERRAR_CAJA}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <MovimientoDialog
        open={movOpen}
        onOpenChange={setMovOpen}
        fondoId={fondo.id}
        persona={persona}
        moneda={fondo.moneda}
        usuarios={usuarios}
      />

      {puedeCerrar && (
        <CerrarCajaDialog
          open={cerrarOpen}
          onOpenChange={setCerrarOpen}
          fondoId={fondo.id}
          persona={fondo.usuario?.nombre ?? "esta persona"}
          moneda={fondo.moneda}
        />
      )}
    </>
  );
}
