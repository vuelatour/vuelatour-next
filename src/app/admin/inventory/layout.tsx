import { getMe } from "@/lib/api/me";
import { AmbitoTienda } from "@/components/admin/tienda/ambito-tienda";
import { BandaTienda } from "@/components/admin/tienda/banda-tienda";
import { CLASE_MODULO_TIENDA } from "@/lib/admin/tienda";

/**
 * MARCO DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153 del API).
 * Envuelve TODO `/admin/inventory/**` (inventario, producto, compras, compra y
 * las cuatro pantallas de dinero): el ámbito de color violeta, la banda con
 * el nombre del módulo y sus pestañas. El pedido del cliente: «aislarlo como
 * si fuera un módulo de otra empresa… con otro color para dar a entender que
 * eso de la tienda solo es de la tienda».
 *
 * `getMe()` ya lo pidió el layout de /admin (cacheado por petición): aquí no
 * sale otra llamada. Sin título de pestaña: cada página pone el suyo.
 */
export default async function TiendaLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  return (
    <div className={`${CLASE_MODULO_TIENDA} space-y-5`} data-marco-tienda>
      <AmbitoTienda />
      <BandaTienda rol={me.rol} />
      {children}
    </div>
  );
}
