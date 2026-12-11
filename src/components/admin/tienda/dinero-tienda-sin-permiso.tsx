import { LockClosedIcon } from "@heroicons/react/24/outline";
import { EmptyState } from "@/components/admin/empty-state";
import { TEXTO_DINERO_TIENDA_SIN_PERMISO, TITULO_DINERO_TIENDA_SIN_PERMISO } from "@/lib/admin/tienda";

/**
 * Candado de las pantallas de DINERO de Air Shop (Balance, Ventas, Gastos y
 * Bancos; 10-dic-2026): el API solo las abre a ADMIN y COORDINADOR (Dirección
 * pasa). Al mecánico o al socio —que sí usan Inventario y Compras— se les
 * dice quién las ve, con la misma cabecera de la pantalla, en vez de un error
 * del API. Mismo patrón que `PantallaSoloDireccion`.
 */
export function DineroTiendaSinPermiso({ seccion, titulo }: { seccion: string; titulo: string }) {
  return (
    <div className="space-y-3" data-dinero-tienda-sin-permiso>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
        <p className="text-sm text-muted-foreground">{seccion}</p>
      </div>
      <EmptyState
        icon={LockClosedIcon}
        title={TITULO_DINERO_TIENDA_SIN_PERMISO}
        description={TEXTO_DINERO_TIENDA_SIN_PERMISO}
      />
    </div>
  );
}
