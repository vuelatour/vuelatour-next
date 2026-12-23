"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/form-field";
import { cn } from "@/lib/utils";
import { cerrarFondoAction, previewCierreCajaAction } from "@/app/admin/caja-chica/actions";
import {
  BOTON_CERRAR_CAJA,
  BOTON_ENTENDIDO,
  ETIQUETA_NOTAS_CIERRE,
  OPCION_NO_DEVOLVIO,
  OPCION_SI_DEVOLVIO,
  PLACEHOLDER_NOTAS_CIERRE,
  TEXTO_CARGANDO_CIERRE,
  TEXTO_CIERRE_NO_CARGO,
  TEXTO_MENU_CERRAR_CAJA,
  TITULO_MENU_CERRAR_CAJA,
  TITULO_QUE_PASA_AL_CERRAR,
  cifrasCierre,
  consecuenciasCierre,
  cuerpoCierre,
  explicacionEfectivo,
  preguntaEfectivo,
  preguntaEfectivoAplica,
  puedeConfirmarCierre,
  tituloBloqueoCierre,
  tituloDialogoCerrar,
  toastCierre,
} from "@/lib/admin/caja-chica-fondo";
import type { DatosCierreCaja, MonedaCaja } from "@/types/caja-chica";
import { PreguntaSiNo } from "./pregunta-si-no";

const TONO_CIFRA: Record<"neutro" | "ambar" | "rojo", string> = {
  neutro: "",
  ambar: "text-amber-600 dark:text-amber-400",
  rojo: "text-destructive",
};

/**
 * «Cerrar caja» GUIADO (23-dic-2026, pedido de la caja madre: un piloto dado
 * de baja con el fondo gastado y «esos gastos están ahí volando»).
 *
 * Al abrir pide la VISTA PREVIA al API (`GET fondos/:id/cierre`): cuánto
 * efectivo conserva la persona según el libro, qué gastos quedan sin reponer
 * y a dónde va cada cosa. Si conserva efectivo, hay que contestar si ya lo
 * devolvió ANTES de poder cerrar (con «Sí» el API registra sola la
 * devolución y su entrada en la caja que la fondea). Si el API dice que no se
 * puede cerrar, se pinta SU motivo y no hay botón de cerrar.
 *
 * Aquí no se calcula nada: cifras del API, textos de
 * `lib/admin/caja-chica-fondo.ts`.
 */
export function CerrarCajaDialog({
  open,
  onOpenChange,
  fondoId,
  persona,
  moneda,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  fondoId: string;
  persona: string;
  moneda: MonedaCaja;
}) {
  const [datos, setDatos] = useState<DatosCierreCaja | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [devolvio, setDevolvio] = useState<boolean | null>(null);
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();
  // Cargando = abierto sin datos ni error; al cerrar se limpia todo (cerrar()).
  const cargando = open && datos == null && errorCarga == null;

  useEffect(() => {
    if (!open) return;
    let activo = true;
    void previewCierreCajaAction(fondoId).then((res) => {
      if (!activo) return;
      if (res.ok && res.data) setDatos(res.data);
      else setErrorCarga(res.error ?? TEXTO_CIERRE_NO_CARGO);
    });
    return () => {
      activo = false;
    };
  }, [open, fondoId]);

  const cerrar = (v: boolean) => {
    if (!v) {
      setDatos(null);
      setErrorCarga(null);
      setDevolvio(null);
      setNotas("");
    }
    onOpenChange(v);
  };

  const confirmar = () => {
    if (!datos || !puedeConfirmarCierre(datos, devolvio)) return;
    startTransition(async () => {
      const res = await cerrarFondoAction(fondoId, cuerpoCierre(datos, devolvio, notas));
      if (res.ok) {
        const t = toastCierre(datos.nombre ?? persona, res.data?.resumen_cierre, datos.moneda ?? moneda);
        toast.success(t.titulo, t.descripcion ? { description: t.descripcion } : undefined);
        cerrar(false);
        return;
      }
      // El libro cambió entre la vista previa y el cierre (alguien capturó un
      // gasto o una reposición): el 409 trae la vista previa NUEVA.
      const nueva = res.details as DatosCierreCaja | null | undefined;
      if (nueva && typeof nueva === "object" && "puede_cerrar" in nueva) {
        setDatos(nueva);
        setDevolvio(null);
      }
      toast.error(res.error ?? "No se pudo cerrar la caja");
    });
  };

  const nombre = datos?.nombre ?? persona;
  const bloqueada = datos != null && !datos.puede_cerrar;

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{tituloDialogoCerrar(nombre)}</DialogTitle>
          <DialogDescription>
            Antes de cerrar, revisa lo que dice el libro de esta caja.
          </DialogDescription>
        </DialogHeader>

        {cargando ? (
          <p className="text-sm text-muted-foreground">{TEXTO_CARGANDO_CIERRE}</p>
        ) : errorCarga ? (
          <p role="alert" className="text-sm text-destructive">
            {errorCarga}
          </p>
        ) : datos ? (
          <div className="space-y-4">
            <dl className="divide-y divide-border rounded-lg border border-border">
              {cifrasCierre(datos).map((c) => (
                <div key={c.clave} className="flex items-baseline justify-between gap-3 px-3 py-2">
                  <dt className="text-sm text-muted-foreground">{c.etiqueta}</dt>
                  <dd className={cn("text-sm font-medium tabular-nums", TONO_CIFRA[c.tono])}>
                    {c.valor}
                  </dd>
                </div>
              ))}
            </dl>

            {bloqueada ? (
              <div
                role="alert"
                className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3"
              >
                <p className="text-sm font-medium text-destructive">
                  {tituloBloqueoCierre(datos.codigo_bloqueo)}
                </p>
                {datos.motivo_bloqueo && <p className="text-sm">{datos.motivo_bloqueo}</p>}
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {TITULO_QUE_PASA_AL_CERRAR}
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {consecuenciasCierre(datos).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>

                {preguntaEfectivoAplica(datos) && (
                  <PreguntaSiNo
                    pregunta={preguntaEfectivo(datos)}
                    si={OPCION_SI_DEVOLVIO}
                    no={OPCION_NO_DEVOLVIO}
                    valor={devolvio}
                    onCambiar={setDevolvio}
                    explicacion={devolvio !== null ? explicacionEfectivo(datos, devolvio) : null}
                    disabled={pending}
                  />
                )}

                <Field label={ETIQUETA_NOTAS_CIERRE}>
                  <Textarea
                    rows={2}
                    maxLength={500}
                    placeholder={PLACEHOLDER_NOTAS_CIERRE}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    disabled={pending}
                  />
                </Field>
              </>
            )}
          </div>
        ) : null}

        <DialogFooter>
          {bloqueada || errorCarga ? (
            <Button type="button" onClick={() => cerrar(false)}>
              {BOTON_ENTENDIDO}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => cerrar(false)} disabled={pending}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={confirmar}
                disabled={pending || !puedeConfirmarCierre(datos, devolvio)}
              >
                {pending ? "Cerrando…" : BOTON_CERRAR_CAJA}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Botón «Cerrar caja…» del detalle de una caja ABIERTA (el menú ⋯ de la
 * lista monta el mismo diálogo desde `fondo-actions.tsx`).
 */
export function CerrarCajaButton({
  fondoId,
  persona,
  moneda,
}: {
  fondoId: string;
  persona: string;
  moneda: MonedaCaja;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        title={TITULO_MENU_CERRAR_CAJA}
      >
        <LockClosedIcon className="h-4 w-4" />
        {TEXTO_MENU_CERRAR_CAJA}
      </Button>
      <CerrarCajaDialog
        open={open}
        onOpenChange={setOpen}
        fondoId={fondoId}
        persona={persona}
        moneda={moneda}
      />
    </>
  );
}
