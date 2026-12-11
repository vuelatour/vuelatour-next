import Link from "next/link";
import { cn } from "@/lib/utils";
import { PERIODOS_TIENDA, type PeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { hrefPeriodoTienda, textoRangoPeriodoTienda } from "@/lib/admin/tienda-dinero";

/**
 * Chips de periodo de las pantallas de dinero de Air Shop (los MISMOS tres de
 * Inventario: Todo · Este mes · Mes pasado). Son enlaces (`?periodo=`): la
 * página vuelve a pedir sus datos al API con el rango nuevo. `conservar` son
 * los otros parámetros de la URL que el chip no debe perder (la vista del
 * Balance); sin él, el enlace de siempre.
 */
export function PeriodoTiendaChips({
  base,
  periodo,
  conservar,
}: {
  base: string;
  periodo: PeriodoTienda;
  conservar?: Readonly<Record<string, string | null | undefined>>;
}) {
  return (
    <div role="group" aria-label="Periodo" className="flex flex-wrap gap-1.5" data-periodo-tienda={periodo}>
      {PERIODOS_TIENDA.map((p) => {
        const activo = p.valor === periodo;
        return (
          <Link
            key={p.valor}
            href={hrefPeriodoTienda(base, p.valor, conservar)}
            prefetch={false}
            aria-current={activo ? "true" : undefined}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activo ? "bg-brand-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {p.etiqueta}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Cabecera común de Balance, Ventas, Gastos y Bancos de Air Shop, COMPACTA
 * (10-dic-2026): el título (la MISMA palabra del menú; el nombre del módulo
 * ya lo dice la banda del marco) con el periodo que se ve en el mismo
 * renglón, y debajo UNA línea chica de para qué sirve. A la derecha, los
 * chips de periodo y las acciones de la pantalla.
 */
export function CabeceraDineroTienda({
  titulo,
  ayuda,
  base,
  periodo,
  rango,
  conservar,
  children,
}: {
  titulo: string;
  ayuda: string;
  /** Ruta de la pantalla (para los chips). */
  base: string;
  periodo: PeriodoTienda;
  rango: { desde: string; hasta: string } | null;
  /** Parámetros de la URL que los chips de periodo conservan (p. ej. la vista del Balance). */
  conservar?: Readonly<Record<string, string | null | undefined>>;
  /** Acciones de la pantalla (botones), a la derecha. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2" data-cabecera-tienda>
      {/* `flex-1`: si no cabe, se parte la línea de ayuda; los botones no bajan de renglón. */}
      <div className="min-w-[14rem] flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
          <p className="text-sm text-muted-foreground" data-periodo-texto>
            Periodo: {textoRangoPeriodoTienda(periodo, rango)}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">{ayuda}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PeriodoTiendaChips base={base} periodo={periodo} conservar={conservar} />
        {children}
      </div>
    </div>
  );
}
