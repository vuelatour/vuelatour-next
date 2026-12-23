"use client";

import { cn } from "@/lib/utils";

/**
 * Pregunta de DOS respuestas que hay que contestar antes de guardar
 * («¿Ya devolvió el efectivo?», «¿Ya se entregó la diferencia?»). Sin
 * respuesta por defecto: `valor` arranca en `null` y quien la usa deja el
 * botón de guardar apagado hasta que se elija una. Debajo se pinta QUÉ va a
 * pasar con la respuesta elegida (texto de `lib/admin/caja-chica-fondo.ts`).
 */
export function PreguntaSiNo({
  pregunta,
  si,
  no,
  valor,
  onCambiar,
  explicacion,
  disabled,
}: {
  pregunta: string;
  si: string;
  no: string;
  valor: boolean | null;
  onCambiar: (v: boolean) => void;
  /** Qué pasa con la respuesta elegida; sin respuesta no se pinta. */
  explicacion?: string | null;
  disabled?: boolean;
}) {
  const opciones: { v: boolean; etiqueta: string }[] = [
    { v: true, etiqueta: si },
    { v: false, etiqueta: no },
  ];
  return (
    <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
      <p className="text-sm font-medium">{pregunta}</p>
      <div role="radiogroup" aria-label={pregunta} className="grid gap-2 sm:grid-cols-2">
        {opciones.map((o) => {
          const activo = valor === o.v;
          return (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={activo}
              disabled={disabled}
              onClick={() => onCambiar(o.v)}
              className={cn(
                "min-h-9 cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted",
              )}
            >
              {o.etiqueta}
            </button>
          );
        })}
      </div>
      {valor !== null && explicacion && (
        <p className="text-xs text-muted-foreground">{explicacion}</p>
      )}
    </div>
  );
}
