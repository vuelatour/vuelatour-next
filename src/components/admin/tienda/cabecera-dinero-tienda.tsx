import Link from "next/link";
import { cn } from "@/lib/utils";
import { PERIODOS_TIENDA, type PeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { KICKER_DINERO_TIENDA, hrefPeriodoTienda, textoRangoPeriodoTienda } from "@/lib/admin/tienda-dinero";

/**
 * Chips de periodo de las pantallas de dinero de Air Shop (los MISMOS tres de
 * Inventario: Todo · Este mes · Mes pasado). Son enlaces (`?periodo=`): la
 * página vuelve a pedir sus datos al API con el rango nuevo.
 */
export function PeriodoTiendaChips({ base, periodo }: { base: string; periodo: PeriodoTienda }) {
  return (
    <div role="group" aria-label="Periodo" className="flex flex-wrap gap-1.5" data-periodo-tienda={periodo}>
      {PERIODOS_TIENDA.map((p) => {
        const activo = p.valor === periodo;
        return (
          <Link
            key={p.valor}
            href={hrefPeriodoTienda(base, p.valor)}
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
 * Cabecera común de Balance, Ventas, Gastos y Bancos de Air Shop: renglón
 * chico + título (la MISMA palabra del menú; el nombre del módulo ya lo dice
 * la banda del marco) + para qué sirve + el periodo que se ve. A la derecha,
 * los chips de periodo y las acciones de la pantalla.
 */
export function CabeceraDineroTienda({
  titulo,
  ayuda,
  base,
  periodo,
  rango,
  children,
}: {
  titulo: string;
  ayuda: string;
  /** Ruta de la pantalla (para los chips). */
  base: string;
  periodo: PeriodoTienda;
  rango: { desde: string; hasta: string } | null;
  /** Acciones de la pantalla (botones), a la derecha. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{KICKER_DINERO_TIENDA}</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{titulo}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{ayuda}</p>
        <p className="mt-1 text-xs text-muted-foreground/80" data-periodo-texto>
          Periodo: {textoRangoPeriodoTienda(periodo, rango)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PeriodoTiendaChips base={base} periodo={periodo} />
        {children}
      </div>
    </div>
  );
}
