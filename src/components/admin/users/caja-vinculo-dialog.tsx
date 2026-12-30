"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Field } from "@/components/admin/form-field";
import {
  getCajaVinculoAction,
  setCajaOrigenAction,
  type CajaVinculoInfo,
} from "@/app/admin/users/actions";
import {
  ETIQUETA_SE_FONDEA_DESDE,
  nombreCajaMadre,
  textoVinculoSoloConsulta,
  type MotivoSoloConsulta,
} from "@/lib/admin/caja-chica-fondo";
import type { User } from "@/types/users";

const SIN_VINCULO = "__ninguna__";

/**
 * Una caja fondeada por otra que quien mira NO mueve, vista desde Usuarios:
 * la suya (28-dic-2026, API 0.0.164) o la de otra persona cuando no es quien
 * la fondea ni Dirección (30-dic-2026, API 0.0.165). Se dice de dónde se
 * fondea y quién cambia el vínculo, sin selector ni botón de guardar (el API
 * respondería 403).
 */
export function VinculoSoloConsulta({
  fondoOrigenId,
  opciones,
  motivo,
}: {
  fondoOrigenId: string | null;
  opciones: ReadonlyArray<{ fondoId: string; nombre: string }>;
  /** De quién es la caja: elige el texto. Sin él, el de la caja propia. */
  motivo?: MotivoSoloConsulta | null;
}) {
  return (
    <div className="space-y-3 text-sm" data-vinculo-solo-consulta="">
      <p>
        <span className="text-muted-foreground">{ETIQUETA_SE_FONDEA_DESDE}: </span>
        <span className="font-medium">{nombreCajaMadre(fondoOrigenId, opciones)}</span>
      </p>
      <p
        role="status"
        className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-muted-foreground"
      >
        {textoVinculoSoloConsulta(motivo)}
      </p>
    </div>
  );
}

/**
 * Vincular la caja chica del usuario con su caja MADRE (pedido de tesorería,
 * 20-ago-2026): cada reposición a la caja vinculada genera automáticamente
 * el descuento (REINTEGRO espejo) en la caja madre. Configurable desde
 * Usuarios para ajustes a futuro.
 */
export function CajaVinculoDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  user: User;
}) {
  const [info, setInfo] = useState<CajaVinculoInfo | null>(null);
  const [seleccion, setSeleccion] = useState<string>(SIN_VINCULO);
  const [retroactivo, setRetroactivo] = useState(false);
  const [pending, startTransition] = useTransition();
  // Cargando = abierto sin datos; al cerrar se limpia info (ver cerrar()).
  const cargando = open && info == null;

  useEffect(() => {
    if (!open) return;
    let activo = true;
    void getCajaVinculoAction(user.id).then((res) => {
      if (!activo) return;
      if (res.ok && res.data) {
        setInfo(res.data);
        setSeleccion(res.data.fondo?.fondo_origen_id ?? SIN_VINCULO);
        setRetroactivo(false);
      } else {
        toast.error(res.error ?? "No se pudo cargar la caja");
        onOpenChange(false);
      }
    });
    return () => {
      activo = false;
    };
  }, [open, user.id, onOpenChange]);

  const cerrar = (v: boolean) => {
    if (!v) setInfo(null);
    onOpenChange(v);
  };

  const fondo = info?.fondo ?? null;
  // Caja fondeada por otra que quien mira no mueve (la suya, 28-dic-2026; o
  // la de otra persona si no es quien la fondea ni Dirección, 30-dic-2026):
  // solo se consulta. Lo decide el API (`solo_consulta`): aquí no se ofrece
  // un guardado que respondería 403.
  const soloConsulta = fondo?.solo_consulta === true;
  // Solo cajas de la MISMA moneda pueden ser madre (el saldo es por moneda).
  const opciones = (info?.opciones ?? []).filter(
    (o) => !fondo || o.moneda === fondo.moneda,
  );
  const cambio = fondo != null && seleccion !== (fondo.fondo_origen_id ?? SIN_VINCULO);
  const vinculando = seleccion !== SIN_VINCULO;
  // Re-ejecutar el retroactivo SIN cambiar de madre es válido (es
  // idempotente: solo crea los espejos que falten — p. ej. si un intento
  // anterior quedó a medias).
  const puedeGuardar = fondo != null && (cambio || (vinculando && retroactivo));

  const guardar = () => {
    if (!fondo) return;
    startTransition(async () => {
      const res = await setCajaOrigenAction(
        fondo.id,
        vinculando ? seleccion : null,
        retroactivo,
      );
      if (res.ok) {
        toast.success(
          vinculando
            ? "Caja vinculada: las reposiciones se descontarán de la caja madre"
            : "Vínculo eliminado",
        );
        cerrar(false);
      } else {
        toast.error(res.error ?? "No se pudo guardar el vínculo");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Caja chica · {user.nombre}</DialogTitle>
          <DialogDescription>
            Si esta caja se fondea desde la caja de un compañero, cada
            reposición que reciba se descuenta automáticamente de esa caja
            madre (movimiento espejo, amarrado a la reposición).
          </DialogDescription>
        </DialogHeader>

        {cargando ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : !fondo ? (
          <p className="text-sm text-muted-foreground">
            {user.nombre} aún no tiene fondo de caja chica. Ábrelo primero en
            Tesorería → Caja chica → Abrir fondo, y regresa aquí para
            vincularlo.
          </p>
        ) : soloConsulta ? (
          <VinculoSoloConsulta
            fondoOrigenId={fondo.fondo_origen_id}
            opciones={info?.opciones ?? []}
            motivo={fondo.motivo_consulta}
          />
        ) : (
          <div className="space-y-4">
            <Field label="Se fondea desde">
              <SearchableSelect
                options={[
                  { value: SIN_VINCULO, label: "Nadie (caja independiente)" },
                  ...opciones.map((o) => ({
                    value: o.fondoId,
                    label: `${o.nombre} · ${o.moneda}`,
                  })),
                ]}
                value={seleccion}
                onChange={(v) => setSeleccion(v ?? SIN_VINCULO)}
                placeholder="Elige la caja madre"
              />
            </Field>
            {vinculando && (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={retroactivo}
                  onChange={(e) => setRetroactivo(e.target.checked)}
                />
                <span>
                  Descontar también las reposiciones YA registradas de esta
                  caja{" "}
                  <span className="text-muted-foreground">
                    (el fondeo histórico que salió de la caja madre y no quedó
                    registrado)
                  </span>
                </span>
              </label>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => cerrar(false)}
            disabled={pending}
          >
            {soloConsulta ? "Cerrar" : "Cancelar"}
          </Button>
          {!soloConsulta && (
            <Button onClick={guardar} disabled={pending || !puedeGuardar}>
              {pending ? "Guardando…" : "Guardar vínculo"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
