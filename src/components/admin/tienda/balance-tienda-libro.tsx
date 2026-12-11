import Link from "next/link";
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { ExcelExportButton } from "@/components/admin/excel-export-button";
import { LibroExcel } from "@/components/admin/reportes/libro-excel";
import { TarjetaErrorCarga } from "@/components/admin/tarjeta-error-carga";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTiendaBalanceLibro } from "@/lib/api/inventory-server";
import { esErrorDeNext } from "@/lib/api/degradar";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { PeriodoTienda } from "@/lib/admin/inventario-utilidad";
import {
  CLAVE_ANCHOS_BALANCE_TIENDA,
  ETIQUETA_VER_RESUMEN,
  VISTA_BALANCE_TIENDA_DEFAULT,
  descargaLibroBalanceTienda,
  errorVistaBalanceTienda,
  hrefBalanceTienda,
  type ErrorLibroTienda,
} from "@/lib/admin/tienda-balance-vista";
import type { LibroExcel as LibroExcelJson } from "@/types/libro-excel";

/**
 * EL BALANCE DE AIR SHOP COMO EXCEL, EN PANTALLA (11-dic-2026, API 0.0.161,
 * invariante 154 del API). UNA llamada (`GET
 * /v1/inventory/tienda/balance/libro`) y CERO cálculos: el libro es el mismo
 * que baja «Descargar Excel» y lo pinta `LibroExcel`, igual que los balances
 * de los aviones. Si el libro no llega se DICE por qué (nunca una hoja vacía)
 * y se ofrecen las dos salidas que sí funcionan: el resumen y la descarga.
 */
export async function BalanceTiendaLibro({
  periodo,
  rango,
}: {
  periodo: PeriodoTienda;
  rango: { desde: string; hasta: string } | null;
}) {
  let libro: LibroExcelJson | null = null;
  let error: ErrorLibroTienda | null = null;
  try {
    libro = (await getTiendaBalanceLibro(rango ?? {})).libro;
  } catch (e) {
    if (esErrorDeNext(e)) throw e;
    console.error("[admin] no se pudo armar el libro del balance de la tienda", e);
    error = errorVistaBalanceTienda(isApiError(e) ? { status: e.status, message: e.message } : {});
  }
  const descarga = descargaLibroBalanceTienda(rango);

  if (libro) {
    return <LibroExcel libro={libro} descarga={descarga} pantalla claveAnchos={CLAVE_ANCHOS_BALANCE_TIENDA} />;
  }
  if (!error) return null;

  const salidas = (
    <div className="flex flex-wrap items-center justify-center gap-2" data-salidas-libro-tienda>
      <Link
        href={hrefBalanceTienda(periodo, VISTA_BALANCE_TIENDA_DEFAULT)}
        prefetch={false}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer")}
      >
        {ETIQUETA_VER_RESUMEN}
      </Link>
      {/* Sin permiso la descarga tampoco pasa: no se ofrece. */}
      {error.motivo !== "permiso" && (
        <ExcelExportButton
          path={descarga.path}
          filename={descarga.filename}
          query={descarga.query}
          label={descarga.label}
        />
      )}
    </div>
  );

  if (error.motivo === "fallo") {
    return (
      <div className="space-y-3" data-error-libro-tienda={error.motivo}>
        <TarjetaErrorCarga titulo={error.titulo} descripcion={error.descripcion} />
        {salidas}
      </div>
    );
  }
  return (
    <Card className="border-amber-300/60" data-error-libro-tienda={error.motivo}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {error.motivo === "permiso" ? <LockClosedIcon className="h-5 w-5 text-amber-600" aria-hidden /> : null}
          {error.titulo}
        </CardTitle>
        <CardDescription>{error.descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="flex justify-start">{salidas}</CardContent>
    </Card>
  );
}
