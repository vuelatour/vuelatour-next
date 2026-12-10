"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BuildingStorefrontIcon } from "@heroicons/react/24/outline";
import { cn } from "@/lib/utils";
import {
  ETIQUETA_NAVEGACION_TIENDA,
  LEMA_TIENDA,
  NOMBRE_TIENDA,
  seccionTiendaActiva,
  seccionesTiendaParaRol,
} from "@/lib/admin/tienda";

/**
 * Banda de identidad de AIR SHOP (10-dic-2026): el nombre del módulo, la
 * frase que dice por qué va aparte y sus pestañas (las MISMAS pantallas del
 * grupo «Air Shop» del menú, filtradas por el rol). Va arriba de TODAS las
 * pantallas de `/admin/inventory/**` (`app/admin/inventory/layout.tsx`).
 *
 * Solo clases `brand-*`: el violeta lo pone el ámbito del marco. La pestaña
 * activa se decide con la URL (`seccionTiendaActiva`): el detalle de un
 * producto enciende «Inventario» y el de una compra, «Compras».
 */
export function BandaTienda({ rol }: { rol: string | null }) {
  const pathname = usePathname();
  const activa = seccionTiendaActiva(pathname);
  const secciones = seccionesTiendaParaRol(rol);

  return (
    <div
      className="rounded-xl border border-brand-500/30 bg-brand-600/10 px-4 pt-3 pb-2.5"
      data-banda-tienda
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
          <BuildingStorefrontIcon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold leading-tight tracking-tight text-brand-300">{NOMBRE_TIENDA}</p>
          <p className="text-xs text-muted-foreground">{LEMA_TIENDA}</p>
        </div>
      </div>
      {secciones.length > 1 && (
        <nav aria-label={ETIQUETA_NAVEGACION_TIENDA} className="mt-3 flex flex-wrap gap-1.5">
          {secciones.map((s) => {
            const esActiva = s.clave === activa;
            return (
              <Link
                key={s.clave}
                href={s.href}
                aria-current={esActiva ? "page" : undefined}
                data-pestana-tienda={s.clave}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  esActiva
                    ? "bg-brand-600 text-white"
                    : "bg-background/60 text-muted-foreground hover:bg-brand-600/20 hover:text-foreground",
                )}
              >
                {s.etiqueta}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
