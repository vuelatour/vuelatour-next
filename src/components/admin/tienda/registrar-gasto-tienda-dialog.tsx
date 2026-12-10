"use client";

import { useEffect, useState, useTransition } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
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
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Field } from "@/components/admin/form-field";
import { CuentaGastoSelector } from "@/components/admin/expenses/cuenta-gasto-selector";
import { ComprobanteArchivo } from "@/components/admin/inventory/compras/compra-gasto-campos";
import { listCardsOptionsAction, type CardOption } from "@/app/admin/users/actions";
import { registrarGastoTiendaAction } from "@/app/admin/inventory/gastos/actions";
import { uploadGastoComprobante } from "@/lib/storage/gasto-fotos";
import { todayCancun } from "@/lib/datetime";
import { ETIQUETA_CAMPO_CUENTA, HINT_CUENTA, medioLlevaCuenta } from "@/lib/admin/cuentas-gasto";
import { MEDIOS_CAPTURA, ayudaMedioPago } from "@/lib/admin/medios-pago";
import {
  ETIQUETA_COMPROBANTE,
  ETIQUETA_FECHA_PAGO_COMPRA,
  ETIQUETA_FOLIO_COMPRA,
  HINT_COMPROBANTE,
  HINT_FECHA_PAGO_COMPRA,
  MSG_MEDIO_REQUERIDO,
  validarTcCompra,
} from "@/lib/admin/compras-estado";
import {
  CATEGORIAS_ALTA_GASTO_TIENDA,
  CONCEPTO_TIENDA_MAX,
  DESCRIPCION_REGISTRAR_GASTO_TIENDA,
  ETIQUETA_REGISTRAR_GASTO_TIENDA,
  HINT_TC_GASTO_TIENDA,
  TEXTO_GASTO_TIENDA_FALLO,
  TOAST_GASTO_TIENDA_REGISTRADO,
  cuerpoGastoTienda,
  formGastoTiendaVacio,
  textoConfirmarGastoTienda,
  tituloConfirmarGastoTienda,
  type FormGastoTienda,
} from "@/lib/admin/tienda-gastos";

const MONEDAS: Array<{ value: "MXN" | "USD"; label: string }> = [
  { value: "MXN", label: "MXN (pesos)" },
  { value: "USD", label: "USD (dólares)" },
];

/**
 * «Registrar gasto de la tienda» (10-dic-2026, API 0.0.159, invariante 153
 * del API): un gasto PROPIO de Air Shop. Sin avión ni vuelo (no se piden:
 * el API los rechazaría) y con las categorías de la tienda. Dinero ⇒
 * confirmación antes de crear. El formulario se monta SOLO abierto: cada
 * apertura arranca limpio. Reglas y textos en `lib/admin/tienda-gastos.ts`.
 */
export function RegistrarGastoTiendaDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="gap-2" onClick={() => setOpen(true)} data-registrar-gasto-tienda>
        <PlusIcon className="h-4 w-4" />
        {ETIQUETA_REGISTRAR_GASTO_TIENDA}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{ETIQUETA_REGISTRAR_GASTO_TIENDA}</DialogTitle>
            <DialogDescription>{DESCRIPCION_REGISTRAR_GASTO_TIENDA}</DialogDescription>
          </DialogHeader>
          {open && <Formulario onCerrar={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Formulario({ onCerrar }: { onCerrar: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormGastoTienda>(() => formGastoTiendaVacio(todayCancun()));
  const [archivo, setArchivo] = useState<File | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [tarjetas, setTarjetas] = useState<CardOption[]>([]);
  const set = (patch: Partial<FormGastoTienda>) => setForm((f) => ({ ...f, ...patch }));

  // Tarjetas del catálogo para «¿con qué tarjeta?» (solo tarjeta corporativa).
  useEffect(() => {
    let cancel = false;
    void listCardsOptionsAction().then((res) => {
      if (!cancel && res.ok && res.data) setTarjetas(res.data);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const veredicto = cuerpoGastoTienda(form, null);
  const tcValido = validarTcCompra(form.tc);

  const pedirConfirmacion = () => {
    if (!veredicto.ok) {
      toast.error(veredicto.error);
      return;
    }
    setConfirmar(true);
  };

  const registrar = () => {
    if (!veredicto.ok) return;
    startTransition(async () => {
      // Primero el comprobante: si la subida falla, no se crea el gasto a medias.
      let fotoPath: string | null = null;
      if (archivo) {
        try {
          fotoPath = await uploadGastoComprobante(archivo);
        } catch (err) {
          setConfirmar(false);
          toast.error(err instanceof Error ? err.message : "No se pudo subir el comprobante");
          return;
        }
      }
      const final = cuerpoGastoTienda(form, fotoPath);
      if (!final.ok) {
        setConfirmar(false);
        toast.error(final.error);
        return;
      }
      const r = await registrarGastoTiendaAction(final.cuerpo);
      setConfirmar(false);
      if (r.ok) {
        toast.success(TOAST_GASTO_TIENDA_REGISTRADO);
        onCerrar();
      } else {
        // El mensaje del API ya viene redactado para el operador.
        toast.error(r.error ?? TEXTO_GASTO_TIENDA_FALLO);
      }
    });
  };

  return (
    <>
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
          <Field label="¿Qué tipo de gasto es?" required>
            <SearchableSelect
              options={CATEGORIAS_ALTA_GASTO_TIENDA.map((c) => ({ ...c }))}
              value={form.categoria}
              onChange={(v) => set({ categoria: v })}
              placeholder="Elige el tipo"
            />
          </Field>
          <Field label={ETIQUETA_FECHA_PAGO_COMPRA} required hint={HINT_FECHA_PAGO_COMPRA}>
            <Input type="date" value={form.fecha} onChange={(e) => set({ fecha: e.target.value })} />
          </Field>
        </div>
        <Field label="¿Qué se pagó?" required>
          <Input
            value={form.concepto}
            onChange={(e) => set({ concepto: e.target.value })}
            maxLength={CONCEPTO_TIENDA_MAX}
            placeholder="Ej. Envío DHL de muestras"
            data-concepto-gasto-tienda
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
          <Field label="Monto" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={form.monto}
              onChange={(e) => set({ monto: e.target.value })}
              placeholder="Ej. 1850.50"
              data-monto-gasto-tienda
            />
          </Field>
          <Field label="Moneda" required>
            <SearchableSelect
              options={MONEDAS}
              value={form.moneda}
              onChange={(v) => set({ moneda: v === "USD" ? "USD" : "MXN", ...(v === "USD" ? {} : { tc: "" }) })}
            />
          </Field>
          {form.moneda === "USD" && (
            <Field
              label="Tipo de cambio"
              hint={HINT_TC_GASTO_TIENDA}
              error={form.tc.trim() !== "" && !tcValido.ok ? tcValido.error : undefined}
            >
              <Input
                type="number"
                step="0.000001"
                min="0"
                inputMode="decimal"
                value={form.tc}
                onChange={(e) => set({ tc: e.target.value })}
                placeholder="Ej. 18.25"
                data-tc-gasto-tienda
              />
            </Field>
          )}
          <Field label="Medio de pago" required hint={ayudaMedioPago(form.medio) ?? undefined}>
            <SearchableSelect
              options={MEDIOS_CAPTURA}
              value={form.medio}
              onChange={(v) =>
                set({
                  medio: v,
                  ...(v !== "TARJETA_CORP" ? { tarjeta: "" } : {}),
                  ...(!medioLlevaCuenta(v) ? { cuenta: "" } : {}),
                })
              }
              placeholder={MSG_MEDIO_REQUERIDO}
            />
          </Field>
          {form.medio === "TARJETA_CORP" ? (
            <Field label="¿Con qué tarjeta?" hint="vacío = la asignada a quien registra">
              <SearchableSelect
                options={[
                  { value: "", label: "Automática (asignada al capturador)" },
                  ...tarjetas.map((c) => ({
                    value: c.terminacion,
                    label: `**** ${c.terminacion} · ${c.nombre_titular}`,
                  })),
                ]}
                value={form.tarjeta}
                onChange={(v) => set({ tarjeta: v })}
                placeholder="Automática"
              />
            </Field>
          ) : medioLlevaCuenta(form.medio) ? (
            <Field label={ETIQUETA_CAMPO_CUENTA} hint={HINT_CUENTA}>
              <CuentaGastoSelector
                key={form.medio}
                medio={form.medio}
                value={form.cuenta}
                onChange={(v) => set({ cuenta: v })}
              />
            </Field>
          ) : null}
          <Field label={ETIQUETA_FOLIO_COMPRA} hint="Opcional.">
            <Input value={form.folio} onChange={(e) => set({ folio: e.target.value })} maxLength={60} />
          </Field>
        </div>
        <Field label={ETIQUETA_COMPROBANTE} hint={HINT_COMPROBANTE}>
          <ComprobanteArchivo archivo={archivo} onArchivo={setArchivo} />
        </Field>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCerrar} disabled={pending}>
          Cancelar
        </Button>
        <Button onClick={pedirConfirmacion} disabled={pending} data-accion="registrar-gasto-tienda">
          {pending ? "Registrando…" : ETIQUETA_REGISTRAR_GASTO_TIENDA}
        </Button>
      </DialogFooter>

      {/* Dinero: confirmación anidada (Esc cierra solo esta). */}
      <AlertDialog open={confirmar} onOpenChange={(o) => !o && !pending && setConfirmar(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{veredicto.ok ? tituloConfirmarGastoTienda(veredicto.cuerpo) : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {veredicto.ok ? textoConfirmarGastoTienda(veredicto.cuerpo) : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Revisar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                registrar();
              }}
            >
              {pending ? "Registrando…" : "Sí, registrar el gasto"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
