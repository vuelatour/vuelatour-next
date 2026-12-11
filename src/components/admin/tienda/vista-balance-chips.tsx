import Link from "next/link";
import { Squares2X2Icon, TableCellsIcon } from "@heroicons/react/24/outline";
import { cn } from "@/lib/utils";
import type { PeriodoTienda } from "@/lib/admin/inventario-utilidad";
import {
  ETIQUETA_GRUPO_VISTA_BALANCE,
  VISTAS_BALANCE_TIENDA,
  hrefBalanceTienda,
  type VistaBalanceTienda,
} from "@/lib/admin/tienda-balance-vista";

const ICONO: Record<VistaBalanceTienda, typeof TableCellsIcon> = {
  resumen: Squares2X2Icon,
  excel: TableCellsIcon,
};

/**
 * «Resumen | Vista Excel» del Balance de Air Shop (11-dic-2026). Son enlaces
 * (`?vista=`): cada vista pide SOLO lo suyo al API. Va enmarcado y con ícono
 * para que no se confunda con los chips de periodo que tiene al lado; el
 * periodo elegido se conserva al cambiar de vista.
 */
export function VistaBalanceTiendaChips({
  periodo,
  vista,
}: {
  periodo: PeriodoTienda;
  vista: VistaBalanceTienda;
}) {
  return (
    <div
      role="group"
      aria-label={ETIQUETA_GRUPO_VISTA_BALANCE}
      className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-border p-0.5"
      data-vista-balance-chips={vista}
    >
      {VISTAS_BALANCE_TIENDA.map((v) => {
        const activo = v.valor === vista;
        const Icono = ICONO[v.valor];
        return (
          <Link
            key={v.valor}
            href={hrefBalanceTienda(periodo, v.valor)}
            prefetch={false}
            title={v.titulo}
            aria-current={activo ? "true" : undefined}
            className={cn(
              "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activo ? "bg-brand-600 text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icono className="h-4 w-4" aria-hidden />
            {v.etiqueta}
          </Link>
        );
      })}
    </div>
  );
}
