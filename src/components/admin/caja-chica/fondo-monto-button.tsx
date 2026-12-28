"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/admin/form-field";
import { cambiarMontoFondoAction } from "@/app/admin/caja-chica/actions";
import {
  OPCION_NO_ENTREGA,
  cuerpoCambioMonto,
  explicacionEntrega,
  opcionSiEntrega,
  planCambioMonto,
  preguntaEntrega,
  puedeGuardarMonto,
  textoDiferenciaFondo,
  toastCambioMonto,
} from "@/lib/admin/caja-chica-fondo";
import type { MonedaCaja } from "@/types/caja-chica";
import { PreguntaSiNo } from "./pregunta-si-no";

/**
 * Fijar/editar el monto NOMINAL del fondo ("su caja es de $6,000") desde el
 * detalle. Con el monto fijado, el header muestra "por reponer" =
 * fondo − saldo (el número del cheque de reposición).
 *
 * AUMENTO DE FONDO (23-dic-2026, pedido de la caja madre): cuando un fondo
 * fijo que ya tenía monto CAMBIA, el diálogo pregunta si la diferencia ya se
 * entregó (o se devolvió, si baja). Con «Sí» el API la registra APARTE como
 * «Aumento de fondo» / «Reducción de fondo» —y su espejo en la caja que la
 * fondea—, en vez de mezclarla con una reposición de gastos; con «Todavía
 * no» solo cambia el monto. Hay que contestar antes de guardar. Textos y
 * reglas: `lib/admin/caja-chica-fondo.ts`.
 */
export function FondoMontoButton({
  fondoId,
  montoActual,
  persona,
  moneda = "MXN",
  esAcumulada = false,
  tieneMadre = false,
  etiqueta,
  titulo,
}: {
  fondoId: string;
  montoActual: number | null;
  persona: string;
  moneda?: MonedaCaja;
  /** Caja acumulada: su monto no mueve efectivo, nunca se pregunta. */
  esAcumulada?: boolean;
  /** La fondea otra caja: la entrega deja además su espejo allá. */
  tieneMadre?: boolean;
  /** Texto del botón cuando no es el «Editar» de la tarjeta (28-dic-2026:
   *  «Cambiar fondo» en cada fila de la caja madre). */
  etiqueta?: string;
  /** Tooltip del botón, con el nombre de la persona en la fila. */
  titulo?: string;
}) {
  const [open, setOpen] = useState(false);
  const [monto, setMonto] = useState("");
  const [entregado, setEntregado] = useState<boolean | null>(null);
  const [pending, startTransition] = useTransition();

  // El formulario se llena AL ABRIR (no en un efecto): `RefreshOnFocus`
  // entrega props nuevas al volver a la pestaña y un reinicio atado a
  // `montoActual` borraría lo tecleado.
  const abrir = () => {
    setMonto(montoActual != null ? String(montoActual) : "");
    setEntregado(null);
    setOpen(true);
  };

  const plan = planCambioMonto({ actual: montoActual, texto: monto, esAcumulada });
  const diferencia = textoDiferenciaFondo(plan, montoActual, moneda);

  const cambiarMonto = (v: string) => {
    setMonto(v);
    // Otro monto = otra diferencia: la respuesta anterior ya no vale.
    setEntregado(null);
  };

  const guardar = () => {
    const cuerpo = cuerpoCambioMonto(plan, entregado);
    if (!cuerpo || !puedeGuardarMonto(plan, entregado)) return;
    startTransition(async () => {
      const res = await cambiarMontoFondoAction(fondoId, cuerpo);
      if (res.ok) {
        const t = toastCambioMonto(res.data, moneda);
        toast.success(t.titulo, t.descripcion ? { description: t.descripcion } : undefined);
        setOpen(false);
      } else {
        // El motivo lo redacta el API (caja cerrada, la entrega no aplica…).
        toast.error(res.error ?? "No se pudo actualizar el fondo");
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        title={titulo ?? "Fijar o editar el monto del fondo"}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <PencilSquareIcon className="h-3.5 w-3.5" />
        {montoActual == null ? "Fijar fondo" : (etiqueta ?? "Editar")}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Monto del fondo</DialogTitle>
            <DialogDescription>
              ¿De cuánto es la caja de {persona}? Con esto se muestra
              &quot;por reponer&quot; = fondo − saldo.
            </DialogDescription>
          </DialogHeader>
          <Field label={`Monto (${moneda})`} hint={diferencia ?? undefined}>
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="Ej. 6000"
              value={monto}
              onChange={(e) => cambiarMonto(e.target.value)}
              disabled={pending}
              autoFocus
            />
          </Field>

          {plan.pregunta && (
            <PreguntaSiNo
              pregunta={preguntaEntrega(plan, moneda)}
              si={opcionSiEntrega(plan)}
              no={OPCION_NO_ENTREGA}
              valor={entregado}
              onCambiar={setEntregado}
              explicacion={
                entregado !== null ? explicacionEntrega(plan, entregado, { moneda, tieneMadre }) : null
              }
              disabled={pending}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={guardar}
              disabled={pending || !puedeGuardarMonto(plan, entregado)}
            >
              {pending ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
