import { fmtUsd } from "@/lib/format";
import { fmtDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import {
  NOTA_CAMBIOS_VERSION,
  TEXTO_VERSION_SIN_CAMBIOS,
  TITULO_DINERO_VERSION,
  cambiosPorVersion,
  textoVerCambiosVersion,
  type CambiosDeVersion,
} from "@/lib/admin/quote-version-cambios";
import type { CotizacionVersion } from "@/types/quotes-persisted";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * «por Itzi Canales»: quién hizo la versión (9-nov-2026, API 0.0.132; pedido
 * de la oficina: «pueden poner quién hace cada versión»). El nombre lo manda
 * el API (`creado_por_nombre`); sin nombre —usuario que ya no existe, API
 * anterior— o si llegara un uuid, null: no se pinta nada (nunca un id).
 */
export function textoAutorVersion(
  v: Pick<CotizacionVersion, "creado_por_nombre"> | null | undefined,
): string | null {
  const nombre = (v?.creado_por_nombre ?? "").trim().replace(/\s+/g, " ");
  if (!nombre || UUID_RE.test(nombre)) return null;
  return `por ${nombre}`;
}

/**
 * TODOS los cambios de una versión contra la anterior (3-dic-2026; pedido de
 * la oficina: el motivo decía «… · +13 más» y no había dónde ver el resto).
 * Se calcula comparando lo que cada versión dejó guardado
 * (`lib/admin/quote-version-cambios`): sirve también para las versiones de
 * antes. Plegado: el historial sigue leyéndose de un vistazo.
 */
function CambiosDeLaVersion({
  anterior,
  version,
  cambios,
}: {
  anterior: number;
  version: number;
  cambios: CambiosDeVersion;
}) {
  const n = cambios.cambios.length + cambios.dinero.length;
  if (n === 0) {
    return (
      <p className="mt-1 text-xs text-muted-foreground" data-cambios-version="sin-cambios">
        {TEXTO_VERSION_SIN_CAMBIOS}
      </p>
    );
  }
  return (
    <details className="mt-1 text-xs" data-cambios-version={version}>
      <summary className="cursor-pointer font-medium text-brand-600 dark:text-brand-400">
        {textoVerCambiosVersion(anterior, version, cambios.cambios.length || cambios.dinero.length)}
      </summary>
      <div className="mt-1.5 space-y-1.5 rounded-md border border-border bg-muted/20 px-3 py-2">
        {cambios.cambios.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-4">
            {cambios.cambios.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        )}
        {cambios.dinero.length > 0 && (
          <>
            <p className="font-medium">{TITULO_DINERO_VERSION}</p>
            <ul className="list-disc space-y-0.5 pl-4 font-mono">
              {cambios.dinero.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </>
        )}
        <p className="text-[11px] text-muted-foreground">{NOTA_CAMBIOS_VERSION}</p>
      </div>
    </details>
  );
}

export function QuoteVersionsTimeline({
  versions,
  currentVersion,
}: {
  versions: CotizacionVersion[];
  currentVersion: number;
}) {
  if (versions.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Sin versiones registradas todavía.
      </p>
    );
  }

  // Mostramos de más reciente a más antigua.
  const ordered = [...versions].sort((a, b) => b.version - a.version);
  // Cada versión contra la inmediata anterior (la primera no tiene con quién).
  const cambiosDe = cambiosPorVersion(versions);

  return (
    <ol className="space-y-4 relative before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-border">
      {ordered.map((v) => {
        const isCurrent = v.version === currentVersion;
        const autor = textoAutorVersion(v);
        const comparacion = cambiosDe.get(v.id);
        return (
          <li key={v.id} className="pl-6 relative">
            <span
              className={cn(
                "absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2",
                isCurrent
                  ? "bg-brand-600 border-brand-600"
                  : "bg-background border-border",
              )}
            />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm font-medium font-mono">
                v{v.version}
                {isCurrent && (
                  <span className="ml-2 text-[10px] uppercase tracking-wider text-brand-600 dark:text-brand-400 font-sans">
                    actual
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {fmtDateTime(v.created_at)}
                {autor && (
                  <span className="font-medium text-foreground" data-autor-version>
                    {" · "}
                    {autor}
                  </span>
                )}
              </p>
            </div>
            <p className="text-sm font-mono font-semibold mt-0.5">
              {fmtUsd(v.monto_total_usd)}
            </p>
            <p className="text-xs text-muted-foreground">
              {v.origen_iata} → {v.destino_iata} · {v.pasajeros}{" "}
              {v.pasajeros === 1 ? "pax" : "pax"} · {v.tarifa_tipo}
            </p>
            {v.motivo && (
              <p className="text-xs text-muted-foreground mt-1 italic">
                &ldquo;{v.motivo}&rdquo;
              </p>
            )}
            {comparacion && (
              <CambiosDeLaVersion
                anterior={comparacion.anterior}
                version={v.version}
                cambios={comparacion.cambios}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
