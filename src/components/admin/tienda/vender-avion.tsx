"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MagnifyingGlassIcon, PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MovimientoDialog } from "@/components/admin/inventory/movimiento-dialog";
import { datosParaVenderAction } from "@/app/admin/inventory/actions";
import { cn } from "@/lib/utils";
import {
  ETIQUETA_CAMBIAR_PRODUCTO,
  PLACEHOLDER_BUSCAR_PRODUCTO,
  PREGUNTA_PRODUCTO,
  TEXTO_BODEGA_VACIA,
  TEXTO_CARGANDO_PRODUCTOS,
  TEXTO_PRODUCTOS_NO_CARGARON,
  TEXTO_SIN_PRODUCTOS,
  TITULO_VENDER,
  filtrarProductosVendibles,
  productosVendibles,
  textoExistencia,
  type DatosParaVender,
  type ProductoParaVenta,
} from "@/lib/admin/tienda-venta";

interface VenderAvionProps {
  /**
   * Bodega y flota YA cargadas (Inventario las tiene). Ausente ⇒ se piden al
   * abrir el diálogo (Ventas): la pantalla no paga esas consultas en cada
   * visita, solo cuando de verdad se va a vender.
   */
  datos?: DatosParaVender;
}

/**
 * «VENDER A UN AVIÓN» en dos pasos (10-dic-2026): 1) la pieza, con buscador;
 * 2) el avión —uno, varios o toda la flota—, la cantidad y el precio. El paso
 * 2 es el diálogo de la salida de bodega de siempre en modo venta
 * (`MovimientoDialog modo="venta"`): un solo camino al API.
 */
export function VenderAvion({ datos: datosIniciales }: VenderAvionProps) {
  const router = useRouter();
  const [paso, setPaso] = useState<"producto" | "venta" | null>(null);
  const [cargados, setCargados] = useState<DatosParaVender | null>(null);
  const [fallo, setFallo] = useState(false);
  const [cargando, iniciarCarga] = useTransition();
  const [consulta, setConsulta] = useState("");
  const [elegidoId, setElegidoId] = useState<string | null>(null);

  const datos = datosIniciales ?? cargados;
  const lista = useMemo(() => productosVendibles(datos?.productos ?? []), [datos]);
  const visibles = useMemo(() => filtrarProductosVendibles(lista, consulta), [lista, consulta]);
  const elegido: ProductoParaVenta | null =
    datos?.productos.find((p) => p.id === elegidoId) ?? null;

  const abrir = () => {
    setConsulta("");
    setElegidoId(null);
    setPaso("producto");
    if (!datos && !cargando) {
      setFallo(false);
      iniciarCarga(async () => {
        const r = await datosParaVenderAction();
        if (r.ok && r.data) setCargados(r.data);
        else setFallo(true);
      });
    }
  };

  const elegir = (id: string) => {
    setElegidoId(id);
    setPaso("venta");
  };

  const primeraVendible = visibles.find((p) => !p.sinExistencia) ?? null;

  return (
    <>
      <Button type="button" onClick={abrir} className="gap-2" data-vender-a-avion>
        <PaperAirplaneIcon className="h-4 w-4" aria-hidden />
        {TITULO_VENDER}
      </Button>

      {/* Paso 1: la pieza. */}
      <Dialog open={paso === "producto"} onOpenChange={(o) => !o && setPaso(null)}>
        <DialogContent className="sm:max-w-lg" data-vender-paso="producto">
          <DialogHeader>
            <DialogTitle>{TITULO_VENDER}</DialogTitle>
            <DialogDescription>{PREGUNTA_PRODUCTO}</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && primeraVendible) {
                  e.preventDefault();
                  elegir(primeraVendible.id);
                }
              }}
              placeholder={PLACEHOLDER_BUSCAR_PRODUCTO}
              aria-label={PREGUNTA_PRODUCTO}
              className="h-10 pl-8"
            />
          </div>
          <div className="max-h-[50vh] min-h-32 overflow-y-auto rounded-lg border border-border" data-lista-productos-venta>
            {!datos ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground" role="status">
                {fallo ? TEXTO_PRODUCTOS_NO_CARGARON : TEXTO_CARGANDO_PRODUCTOS}
              </p>
            ) : lista.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">{TEXTO_BODEGA_VACIA}</p>
            ) : visibles.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">{TEXTO_SIN_PRODUCTOS}</p>
            ) : (
              <ul className="divide-y divide-border">
                {visibles.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={p.sinExistencia}
                      onClick={() => elegir(p.id)}
                      data-producto-venta={p.id}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left transition-colors outline-none hover:bg-brand-600/10 focus-visible:bg-brand-600/10 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.nombre}</span>
                        {p.detalle && (
                          <span className="block truncate text-xs text-muted-foreground">{p.detalle}</span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-xs tabular-nums",
                          p.sinExistencia ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
                        )}
                      >
                        {textoExistencia(p.existencia, p.unidad)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Paso 2: el avión, la cantidad y el precio (la salida de bodega de siempre). */}
      {elegido && datos && (
        <MovimientoDialog
          modo="venta"
          open={paso === "venta"}
          onOpenChange={(o) => !o && setPaso(null)}
          itemId={elegido.id}
          itemNombre={elegido.nombre}
          unidad={elegido.unidad}
          existencia={elegido.stock}
          precioVenta={elegido.precio_venta}
          precioVentaMoneda={elegido.precio_venta_moneda}
          empaques={elegido.empaques}
          aircraft={datos.aircraft}
          providers={[]}
          margenVentaPct={datos.margenVentaPct}
          tieneCostoVigente={elegido.tieneCostoVigente}
          tcHoy={datos.tcHoy}
          encabezadoVenta={
            <button
              type="button"
              onClick={() => setPaso("producto")}
              className="cursor-pointer text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
              data-cambiar-producto-venta
            >
              {ETIQUETA_CAMBIAR_PRODUCTO}
            </button>
          }
          alRegistrar={() => {
            // Las existencias cambiaron: lo cargado aquí ya es viejo, y la
            // pantalla abierta (Ventas, Inventario) se vuelve a pedir.
            setCargados(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
