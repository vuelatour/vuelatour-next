"use client";

import { useState, useTransition } from "react";
import { toastMesCerradoSiAplica } from "@/components/admin/aviso-mes-cerrado";
import { useRouter } from "next/navigation";
import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BuildingStorefrontIcon,
  CheckBadgeIcon,
  EllipsisHorizontalIcon,
  PencilIcon,
  ShoppingCartIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  deleteGastoAction,
  dismissDuplicadoAction,
  moverGastoATiendaAction,
  vistoBuenoGastoAction,
} from "@/app/admin/expenses/actions";
import { createCompraAction } from "@/app/admin/inventory/compras/actions";
import { ExpenseVerifyDialog } from "./expense-verify-dialog";
import { RepartoDialog } from "./reparto-dialog";
import { CompraLinkDialog } from "./compra-link-dialog";
import { MarcarPagadoDialog } from "./marcar-pagado-dialog";
import { TEXTO_MARCAR_PAGADO, porPagarVigente } from "@/lib/admin/gasto-por-pagar";
import { esCategoriaCompra } from "@/types/compras";
// Fuente única sincronizada con el API: antes un Set local sin
// GASOLINA/VISITA escondía el menú "Repartir" para esas categorías.
import { CATEGORIAS_REPARTIBLES } from "@/lib/admin/categorias-gasto";
import {
  etiquetaAccionesGasto,
  puedeDarVistoBuenoGasto,
  puedeEliminarGasto,
  puedeMarcarPagadoGasto,
} from "@/lib/admin/gasto-acciones";
import {
  BOTON_CONFIRMAR_MOVER_A_TIENDA,
  ETIQUETA_MOVER_A_TIENDA,
  ETIQUETA_VER_EN_TIENDA,
  HREF_TIENDA_POR_CONVERTIR,
  TEXTO_COMO_REGRESAR_DE_TIENDA,
  TEXTO_MOVER_A_TIENDA_FALLO,
  TEXTO_MOVIENDO_A_TIENDA,
  TEXTO_QUE_PASA_AL_MOVER,
  TITULO_MOVER_A_TIENDA,
  TOAST_MOVIDO_A_TIENDA,
  TOAST_MOVIDO_A_TIENDA_DETALLE,
  puedeMoverATiendaRol,
  puedeMoverseATienda,
  resumenGastoAMover,
  textoDineroAlMover,
} from "@/lib/admin/mover-a-tienda";
import { fmtMonto } from "@/lib/format";
import type { Gasto } from "@/types/expenses";
import type { AvionCatalogoGasto } from "@/lib/admin/combustibles";

interface ExpenseActionsProps {
  gasto: Gasto;
  aircraft: AvionCatalogoGasto[];
  providers: { id: string; nombre: string }[];
  /** URL firmada de la foto del comprobante (bucket privado), si tiene. */
  fotoUrl?: string;
  /**
   * Rol de quien mira (1-oct-2026): esconde «Eliminar» y «Dar visto bueno»
   * a quien el API se los rechazaría (`lib/admin/gasto-acciones.ts`). Sin
   * dato no se esconde nada: el API sigue siendo el candado.
   */
  rol?: string | null;
  /**
   * «Mover a la tienda» (5-dic-2026): solo la pantalla Gastos la enciende. Es
   * ahí donde la oficina separa lo que es de la tienda; el detalle del vuelo,
   * la caja chica y Combustibles no la ofrecen.
   */
  conMoverATienda?: boolean;
}

export function ExpenseActions({
  gasto,
  aircraft,
  providers,
  fotoUrl,
  rol,
  conMoverATienda = false,
}: ExpenseActionsProps) {
  const router = useRouter();
  const [openEdit, setOpenEdit] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [openReparto, setOpenReparto] = useState(false);
  const [openCrearCompra, setOpenCrearCompra] = useState(false);
  const [openLigarCompra, setOpenLigarCompra] = useState(false);
  const [openMoverTienda, setOpenMoverTienda] = useState(false);
  // «Marcar pagado» (19-oct-2026, API 0.0.95): solo si el API dice que el
  // gasto sigue por pagar (`estado_pago` ≠ PAGADO; sin la llave, nada) y el
  // rol puede hacer el PATCH (SOCIO/ANALISTA recibirían 403: revisión P19).
  const [openPagado, setOpenPagado] = useState(false);
  const porPagar = porPagarVigente(gasto) && puedeMarcarPagadoGasto(rol);
  const [pending, startTransition] = useTransition();

  const repartible =
    !gasto.vuelo_id && CATEGORIAS_REPARTIBLES.has(gasto.categoria);
  const enCompra = !!gasto.compra_id;
  // Misma regla que la casilla "Unir en compra" (fuente única en types/compras).
  const compraPosible = !enCompra && esCategoriaCompra(gasto.categoria);
  const puedeEliminar = puedeEliminarGasto(rol);
  // «Mover a la tienda»: reglas PURAS en `lib/admin/mover-a-tienda.ts`.
  const movibleATienda = conMoverATienda && puedeMoverATiendaRol(rol) && puedeMoverseATienda(gasto);
  const dineroAlMover = textoDineroAlMover(gasto);
  const puedeVistoBueno = puedeDarVistoBuenoGasto(rol);

  const dismiss = () => {
    startTransition(async () => {
      const r = await dismissDuplicadoAction(gasto.id);
      if (r.ok) toast.success("Marcado como no duplicado");
      else toast.error(r.error ?? "Error");
    });
  };

  const darVistoBueno = () => {
    startTransition(async () => {
      const r = await vistoBuenoGastoAction(gasto.id);
      if (r.ok) toast.success("Visto bueno registrado");
      else toast.error(r.error ?? "Error");
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const r = await deleteGastoAction(gasto.id);
      if (r.ok) {
        toast.success("Gasto eliminado");
        setOpenDelete(false);
      } else if (toastMesCerradoSiAplica(r)) {
        // 409 `MES_CERRADO` (API 0.0.88): aviso con «Ir a Reportes».
        setOpenDelete(false);
      } else {
        toast.error(r.error ?? "Error al eliminar");
      }
    });
  };

  /** Marca el gasto como de la tienda: sale de Gastos y aparece en Compras de la tienda. */
  const moverATienda = () => {
    startTransition(async () => {
      const r = await moverGastoATiendaAction(gasto.id, { if_updated_at: gasto.updated_at });
      if (r.ok) {
        setOpenMoverTienda(false);
        toast.success(TOAST_MOVIDO_A_TIENDA, {
          description: TOAST_MOVIDO_A_TIENDA_DETALLE,
          action: { label: ETIQUETA_VER_EN_TIENDA, onClick: () => router.push(HREF_TIENDA_POR_CONVERTIR) },
        });
      } else if (toastMesCerradoSiAplica(r)) {
        setOpenMoverTienda(false);
      } else {
        toast.error(r.error ?? TEXTO_MOVER_A_TIENDA_FALLO);
      }
    });
  };

  /** Este gasto ES la factura de mercancía: nace la compra y se abre. */
  const crearCompra = () => {
    startTransition(async () => {
      const r = await createCompraAction({ gasto_mercancia_id: gasto.id });
      if (r.ok && r.data) {
        toast.success(`Compra #${r.data.folio} creada`);
        setOpenCrearCompra(false);
        router.push(`/admin/inventory/compras/${r.data.id}`);
      } else {
        toast.error(r.error ?? "No se pudo crear la compra");
      }
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={etiquetaAccionesGasto(gasto)}
          title="Más acciones"
        >
          <EllipsisHorizontalIcon className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {porPagar && (
            <DropdownMenuItem onClick={() => setOpenPagado(true)} className="cursor-pointer gap-2">
              <BanknotesIcon className="h-4 w-4" />
              {TEXTO_MARCAR_PAGADO}
            </DropdownMenuItem>
          )}
          {gasto.requiere_visto_bueno === true && puedeVistoBueno && (
            <DropdownMenuItem onClick={darVistoBueno} className="cursor-pointer gap-2">
              <CheckBadgeIcon className="h-4 w-4" />
              Dar visto bueno (prellenado IA)
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setOpenEdit(true)} className="cursor-pointer gap-2">
            <PencilIcon className="h-4 w-4" />
            Verificar / editar
          </DropdownMenuItem>
          {enCompra && gasto.compra && (
            <DropdownMenuItem
              onClick={() => router.push(`/admin/inventory/compras/${gasto.compra!.id}`)}
              className="cursor-pointer gap-2"
            >
              <ShoppingCartIcon className="h-4 w-4" />
              Ver compra #{gasto.compra.folio}
            </DropdownMenuItem>
          )}
          {compraPosible && (
            <>
              <DropdownMenuItem onClick={() => setOpenCrearCompra(true)} className="cursor-pointer gap-2">
                <ShoppingCartIcon className="h-4 w-4" />
                Crear compra con esta factura
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setOpenLigarCompra(true)} className="cursor-pointer gap-2">
                <ShoppingCartIcon className="h-4 w-4" />
                Agregar a una compra abierta
              </DropdownMenuItem>
            </>
          )}
          {movibleATienda && (
            <DropdownMenuItem
              onClick={() => setOpenMoverTienda(true)}
              className="cursor-pointer gap-2"
              data-mover-a-tienda={gasto.id}
            >
              <BuildingStorefrontIcon className="h-4 w-4" />
              {ETIQUETA_MOVER_A_TIENDA}
            </DropdownMenuItem>
          )}
          {repartible && (
            <DropdownMenuItem onClick={() => setOpenReparto(true)} className="cursor-pointer gap-2">
              <ArrowsRightLeftIcon className="h-4 w-4" />
              Repartir entre aviones
            </DropdownMenuItem>
          )}
          {gasto.duplicado_sospechado && (
            <DropdownMenuItem onClick={dismiss} className="cursor-pointer gap-2">
              <CheckBadgeIcon className="h-4 w-4" />
              No es duplicado
            </DropdownMenuItem>
          )}
          {puedeEliminar && (
            <DropdownMenuItem
              onClick={() => setOpenDelete(true)}
              className="cursor-pointer gap-2 text-destructive focus:text-destructive"
            >
              <TrashIcon className="h-4 w-4" />
              Eliminar
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {openPagado && <MarcarPagadoDialog gasto={gasto} onCerrar={() => setOpenPagado(false)} />}

      <ExpenseVerifyDialog
        open={openEdit}
        onOpenChange={setOpenEdit}
        gasto={gasto}
        aircraft={aircraft}
        providers={providers}
        fotoUrl={fotoUrl}
      />

      {repartible && (
        <RepartoDialog
          open={openReparto}
          onOpenChange={setOpenReparto}
          gasto={{
            id: gasto.id,
            categoria: gasto.categoria,
            monto: Number(gasto.monto),
            moneda: gasto.moneda,
            fecha_gasto: gasto.fecha_gasto,
            descripcion:
              [
                (gasto.notas ?? "").split("\n")[0].trim() || null,
                gasto.proveedor?.nombre ?? null,
              ]
                .filter(Boolean)
                .join(" · ") || null,
          }}
        />
      )}

      {compraPosible && (
        <CompraLinkDialog
          open={openLigarCompra}
          onOpenChange={setOpenLigarCompra}
          gasto={gasto}
        />
      )}

      {movibleATienda && (
        <AlertDialog open={openMoverTienda} onOpenChange={setOpenMoverTienda}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{TITULO_MOVER_A_TIENDA}</AlertDialogTitle>
              <AlertDialogDescription render={<div />} className="space-y-2">
                <p className="font-medium text-foreground">
                  {resumenGastoAMover(gasto, fmtMonto(gasto.monto, gasto.moneda))}
                </p>
                <p>{TEXTO_QUE_PASA_AL_MOVER}</p>
                <p
                  data-aviso-dinero={dineroAlMover.aviso ? "1" : "0"}
                  className={dineroAlMover.aviso ? "text-amber-700 dark:text-amber-400" : undefined}
                >
                  {dineroAlMover.texto}
                </p>
                <p>{TEXTO_COMO_REGRESAR_DE_TIENDA}</p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  moverATienda();
                }}
                disabled={pending}
              >
                {pending ? TEXTO_MOVIENDO_A_TIENDA : BOTON_CONFIRMAR_MOVER_A_TIENDA}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <AlertDialog open={openCrearCompra} onOpenChange={setOpenCrearCompra}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Crear una compra con esta factura?</AlertDialogTitle>
            <AlertDialogDescription>
              Este gasto queda como la factura de MERCANCÍA de una compra nueva. En la compra
              capturas las refacciones y ligas el envío y los impuestos cuando lleguen; al
              recibirla en bodega entra cada pieza con su costo real.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                crearCompra();
              }}
              disabled={pending}
            >
              {pending ? "Creando…" : "Crear compra"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={openDelete} onOpenChange={setOpenDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este gasto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se borra el registro del gasto.
              {enCompra && " Deja de contar en su compra."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? "Eliminando…" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
