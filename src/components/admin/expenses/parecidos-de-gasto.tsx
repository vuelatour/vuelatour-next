import { ComprobantePreview } from "@/components/admin/comprobante-preview";
import {
  ALT_FOTO_PARECIDO,
  ETIQUETA_ABRIR_PARECIDO,
  PARECIDOS_A_LA_VISTA,
  TITULO_ABRIR_PARECIDO,
  textoVerMasParecidos,
  vistaParecidos,
  type VistaParecido,
} from "@/lib/admin/gasto-parecidos";
import type { Gasto } from "@/types/expenses";

/**
 * Bajo el concepto de un «¿Duplicado?»: con cuáles gastos lo relaciona el
 * sistema (3-dic-2026, API 0.0.157). Cada parecido trae lo necesario para
 * compararlos sin salir de la fila (fecha, categoría, monto, forma de pago,
 * concepto, avión, vuelo, quién y cuándo lo capturó, su comprobante) y un
 * enlace que lo abre en otra pestaña para corregirlo o borrarlo.
 *
 * Los dos más cercanos van a la vista; el resto, plegado (un monto que se
 * repite mucho, como una propina de $100, no debe volver la fila una torre).
 * Solo pinta: los textos salen de `lib/admin/gasto-parecidos` y la regla es
 * del API. Sin `parecidos` (API previo) no se pinta nada. Sin manejadores de
 * eventos: también sirve dentro de un Server Component.
 */
export function ParecidosDeGasto({
  gasto,
  fotoUrls,
}: {
  gasto: Pick<Gasto, "duplicado_sospechado" | "parecidos" | "parecidos_total">;
  fotoUrls: Record<string, string>;
}) {
  const vista = vistaParecidos(gasto);
  if (!vista) return null;
  const aLaVista = vista.items.slice(0, PARECIDOS_A_LA_VISTA);
  const plegados = vista.items.slice(PARECIDOS_A_LA_VISTA);
  const fila = (p: VistaParecido) => {
    const firmada = p.fotoPath ? fotoUrls[p.fotoPath] : undefined;
    return (
      <li key={p.id} className="flex items-start gap-2" data-parecido={p.id}>
        {p.fotoPath && firmada && (
          <div className="shrink-0">
            <ComprobantePreview bucket="gasto-fotos" path={p.fotoPath} url={firmada} alt={ALT_FOTO_PARECIDO} />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-medium text-foreground">{p.principal}</p>
          {p.concepto && (
            <p className="line-clamp-2 text-muted-foreground" title={p.concepto}>
              {p.concepto}
            </p>
          )}
          {p.detalle && <p className="text-muted-foreground">{p.detalle}</p>}
          <p className="text-muted-foreground">{[p.porQue, ...p.marcas].join(" · ")}</p>
          <a
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            title={TITULO_ABRIR_PARECIDO}
            className="font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700 dark:text-brand-400"
          >
            {ETIQUETA_ABRIR_PARECIDO}
          </a>
        </div>
      </li>
    );
  };
  return (
    <div
      data-parecidos=""
      className="mt-1.5 rounded-md border border-amber-500/40 bg-amber-500/5 px-2 py-1.5 text-[11px] leading-snug"
    >
      <p className="font-medium text-amber-700 dark:text-amber-300">{vista.titulo}</p>
      {aLaVista.length > 0 && <ul className="mt-1 space-y-2">{aLaVista.map(fila)}</ul>}
      {plegados.length > 0 && (
        <details className="mt-1.5" data-parecidos-mas="">
          <summary className="cursor-pointer font-medium text-amber-700 dark:text-amber-300">
            {textoVerMasParecidos(plegados.length)}
          </summary>
          <ul className="mt-1.5 space-y-2">{plegados.map(fila)}</ul>
        </details>
      )}
    </div>
  );
}
