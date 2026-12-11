"use client";

import { useState } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { ItemFormDialog } from "./item-form-dialog";
import type { InventarioUbicacion } from "@/types/inventory";

export function ItemCreateButton({
  categorias,
  ubicaciones,
  puedeAdministrarUbicaciones = false,
  margenVentaPct,
  tcHoy,
  variant = "default",
}: {
  categorias?: string[];
  /** Catálogo de ubicaciones; null/ausente = input de texto de siempre. */
  ubicaciones?: InventarioUbicacion[] | null;
  /** ADMIN/MECANICO: agregar/administrar ubicaciones desde el formulario. */
  puedeAdministrarUbicaciones?: boolean;
  /** Margen de la tienda (solo textos del formulario). */
  margenVentaPct?: number | null;
  /** T.C. oficial de hoy para la «Entrada inicial» en pesos (null = hoy no hay; ausente = no se consultó). */
  tcHoy?: number | null;
  /** `outline` cuando en la pantalla hay otra acción principal. */
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} className="gap-2" variant={variant}>
        <PlusIcon className="h-4 w-4" />
        Nuevo ítem
      </Button>
      <ItemFormDialog
        open={open}
        onOpenChange={setOpen}
        categorias={categorias}
        ubicaciones={ubicaciones}
        puedeAdministrarUbicaciones={puedeAdministrarUbicaciones}
        margenVentaPct={margenVentaPct}
        tcHoy={tcHoy}
      />
    </>
  );
}
