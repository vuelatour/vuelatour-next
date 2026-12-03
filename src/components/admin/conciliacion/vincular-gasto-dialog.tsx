"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SearchableSelect,
  type SearchableSelectOption,
} from "@/components/ui/searchable-select";
import { Switch } from "@/components/ui/switch";
import dynamic from "next/dynamic";
import { Textarea } from "@/components/ui/textarea";
import {
  corregirFechaGastoAction,
  gastosCandidatosAction,
  linkMovimientoAction,
  linkMovimientoGastosAction,
  sugerirMovimientoAction,
  type ActionResult,
} from "@/app/admin/conciliacion/actions";
import {
  descripcionCandidatoGasto,
  etiquetaCandidatoGasto,
  motivoPendienteDe,
  textoConfianza,
  tituloDescripcionCandidatoGasto,
  avisoCuentaDistinta,
} from "@/lib/admin/conciliacion-auto";
import {
  BOTON_CANCELAR,
  BOTON_REINTENTAR,
  BOTON_SUGERIR_IA,
  BOTON_VOLVER_A_BUSCAR,
  BUSCANDO_SUGERENCIA_IA,
  DEBOUNCE_BUSQUEDA_MS,
  ETIQUETA_LIGAS_EXCLUIDOS,
  ETIQUETA_SUGERENCIA_IA,
  ETIQUETA_SUGERIDO,
  LARGO_MAX_BUSQUEDA,
  MSG_ELIGE_UN_GASTO,
  MSG_SIN_CONEXION,
  MSG_TOPE_GASTOS_LOTE,
  MAX_GASTOS_LOTE,
  NOTA_IA_PROPONE,
  NOTA_VENTANA_CARGO,
  PLACEHOLDER_BUSCAR_GASTO,
  TEXTO_IA_NO_DISPONIBLE,
  TEXTO_VINCULANDO,
  TITULO_VINCULAR_GASTO,
  VENTANA_AMPLIADA_DIAS,
  VENTANA_CARGO_DIAS,
  bloqueoDeFila,
  botonVincularGastos,
  busquedaAlCambiarNoBancarios,
  busquedaParaApi,
  busquedaParaMostrarNoBancarios,
  conSugeridoAlFrente,
  descripcionVincularGasto,
  esApiSinLote,
  estadoBuscadorGastos,
  estadoLoteCargo,
  etiquetaListaCandidatos,
  fichaCandidatoGasto,
  fichaSugerida,
  idsParaVincular,
  listaConMarcadosPrimero,
  marcadosTrasSugerencia,
  mensajeApiSinLote,
  mensajeErrorBusquedaGastos,
  mensajeErrorVincularGastos,
  opcionesRespaldoVincular,
  textoAmpliarVentana,
  textoErrorSugerencia,
  textoExcluidosCandidatos,
  textoIaSinPropuesta,
  textoMotivoPendienteDialogo,
  textoSugeridoSinMarcar,
  textoSumaLote,
  textoVetadosAlVincular,
  toastVinculoGastos,
  type AvisoExcluidos,
  type BusquedaPuestaPorInterruptor,
  type TonoSumaLote,
} from "@/lib/admin/conciliacion-lote";
import {
  AYUDA_INCLUIR_NO_BANCARIOS,
  AYUDA_JUSTIFICACION,
  BOTON_COPIAR_RAZON,
  BOTON_MOSTRAR_NO_BANCARIOS,
  ETIQUETA_INCLUIR_NO_BANCARIOS,
  JUSTIFICACION_MAX,
  MSG_FALTA_JUSTIFICACION,
  MSG_RAZON_COPIADA,
  MSG_RAZON_NO_COPIADA,
  PLACEHOLDER_JUSTIFICACION,
  apiOfreceNoBancarios,
  esCandidatoNoBancario,
  esMedioNoBancario,
  estadoJustificacion,
  etiquetaJustificacion,
  etiquetaMedioNoBancario,
  hayNoBancariosMarcados,
  justificacionParaEnviar,
  marcadosConNoBancarios,
  marcadosSinNoBancarios,
  textoDesmarcadosNoBancarios,
  tituloBadgeCandidatoNoBancario,
  toastsTrasVincular,
  type AvisoRazonNoAnotada,
  type TonoJustificacion,
} from "@/lib/admin/conciliacion-no-bancario";
import {
  BOTON_ABRIR_CREAR,
  BOTON_VOLVER,
  DIAS_DUPLICADOS,
  ETIQUETA_DUPLICADOS,
  MOTIVO_NO_BANCARIO_SIN_VINCULO,
  NOTA_PRELLENADO,
  TEXTO_BUSCANDO_DUPLICADOS,
  TEXTO_DUPLICADOS_NO_LEIDOS,
  TEXTO_SIN_DUPLICADOS,
  TITULO_ABRIR_CREAR,
  TITULO_CREAR_DESDE_CARGO,
  botonCrear,
  casillaConfirmacion,
  duplicadosDeRespuesta,
  prefillGastoDesdeCargo,
  puedeCrear,
  textoContextoCrear,
  textoResumenCargo,
  textoTrasCrear,
  veredictoIa,
  type CatalogosGastoDesdeCargo,
  type VeredictoIa,
} from "@/lib/admin/gasto-desde-cargo";
import {
  ETIQUETA_COINCIDE_FACTURA,
  TITULO_COINCIDE_FACTURA,
  avisoFacturaEnCandidatos,
} from "@/lib/admin/conciliacion-factura-concepto";
import {
  PLACEHOLDER_BUSCAR_GASTO_CON_USD,
  PLACEHOLDER_BUSCAR_GASTO_SIN_TC,
  apiCruzaConOficial,
  avisoTcSinLectura,
  avisoVincularCruzado,
  lineaTcCandidato,
} from "@/lib/admin/conciliacion-tc";
import {
  AYUDA_CORREGIR_FECHA,
  BOTON_DESHACER_FECHA,
  BOTON_FECHA_FILA,
  MSG_DESHACER_INCIERTO,
  TITULO_DESHACER_INCIERTO,
  TITULO_NO_SE_DESHIZO,
  conFechaCorregida,
  conFechasCorregidas,
  etiquetaBotonFecha,
  mensajeErrorFechaGasto,
  nudgeFechaMarcado,
  puedeCorregirFechaDeCandidato,
  registrarFechaCorregida,
  resultadoCorregirFecha,
  toastFechaCorregida,
  toastFechaRestaurada,
  type FechasCorregidas,
} from "@/lib/admin/conciliacion-fecha-gasto";
import type { Gasto } from "@/types/expenses";
import { cn } from "@/lib/utils";
import type {
  CambioFechaGasto,
  GastoCandidato,
  GastosCandidatosResponse,
  MovimientoBancario,
  SugerenciaConciliacion,
} from "@/types/conciliacion";

interface VincularGastoDialogProps {
  /** El CARGO del banco que se va a ligar (uno o varios gastos). */
  movimiento: MovimientoBancario;
  /** Lista precargada de la página: solo es el RESPALDO con un API previo. */
  gastos: SearchableSelectOption[];
  /** Abrir pidiendo la sugerencia de la IA («Sugerir con IA» del menú). */
  conIa?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Catálogos del alta de gasto (12-oct-2026, «¿No está el gasto? Créalo»):
   *  aviones con su combustible y proveedores. Sin ellos no se ofrece crear. */
  catalogosGasto?: CatalogosGastoDesdeCargo | null;
}

/**
 * «Vincular gasto» de un CARGO (2-oct-2026, API 0.0.52): UNA lista con
 * casillas de los gastos candidatos del servidor (±30 días, buscador por
 * monto / proveedor / nota) para ligar el cargo con UNO o con VARIOS gastos
 * (los SPEI de SAESA pagan 2 o 3 facturas a la vez). La suma de lo marcado es
 * solo una GUÍA: quien acepta o rechaza es el API. Un API previo (sin la ruta
 * de candidatos) deja la lista precargada de siempre, un solo gasto.
 */
export function VincularGastoDialog({
  movimiento,
  gastos,
  conIa = false,
  open,
  onOpenChange,
  catalogosGasto = null,
}: VincularGastoDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{TITULO_VINCULAR_GASTO}</DialogTitle>
          <DialogDescription>{descripcionVincularGasto(movimiento)}</DialogDescription>
        </DialogHeader>
        {open && (
          <SelectorGastos
            movimiento={movimiento}
            gastos={gastos}
            conIa={conIa}
            catalogosGasto={catalogosGasto}
            onCerrar={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * El vacío de la lista y, debajo, en ámbar, POR QUÉ no salen los gastos del
 * MISMO monto (6-oct-2026, caso real: tres gastos de $212.00 en EFECTIVO y la
 * oficina creyó que era un bug): una frase por motivo
 * (`textoExcluidosCandidatos`), las ligas de cada gasto en OTRA pestaña (el
 * diálogo se queda abierto) y «Volver a buscar» para repetir la búsqueda tras
 * corregir el gasto. La frase de los gastos en EFECTIVO lleva «Mostrar estos
 * gastos» (`a.mostrar`, 6-oct-2026): enciende el interruptor y los trae. Sin
 * avisos (API previo o nada que explicar) el marcado es IDÉNTICO al de antes
 * (lo congela el test).
 */
export function VacioCandidatos({
  texto,
  avisos,
  onVolverABuscar,
  onMostrarNoBancarios,
}: {
  /** null = sin renglón de vacío (solo los avisos, p. ej. bajo una lista). */
  texto?: string | null;
  avisos: readonly AvisoExcluidos[];
  onVolverABuscar?: () => void;
  onMostrarNoBancarios?: (m: NonNullable<AvisoExcluidos["mostrar"]>) => void;
}) {
  const vacio = texto ? (
    <p className="px-3 py-4 text-center text-xs text-muted-foreground">{texto}</p>
  ) : null;
  if (avisos.length === 0) return vacio;
  return (
    <>
      {vacio}
      <div className="space-y-2 bg-amber-500/5 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-300">
        {avisos.map((a, i) => (
          <div key={`${a.motivo}-${i}`} className="space-y-0.5">
            <p>{a.texto}</p>
            {a.mostrar && onMostrarNoBancarios && (
              <BotonMostrarNoBancarios mostrar={a.mostrar} onMostrar={onMostrarNoBancarios} />
            )}
            {a.ligas.length > 0 && (
              <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px]">
                <span>{ETIQUETA_LIGAS_EXCLUIDOS}</span>
                {a.ligas.map((l) => (
                  <Link
                    key={l.key}
                    href={l.href}
                    target="_blank"
                    prefetch={false}
                    title={l.titulo}
                    className="text-brand-600 underline underline-offset-2 hover:no-underline"
                  >
                    {l.texto}
                  </Link>
                ))}
              </p>
            )}
          </div>
        ))}
        {onVolverABuscar && (
          <button
            type="button"
            className="cursor-pointer text-brand-600 underline underline-offset-2 hover:no-underline"
            onClick={onVolverABuscar}
          >
            {BOTON_VOLVER_A_BUSCAR}
          </button>
        )}
      </div>
    </>
  );
}

/** «Mostrar estos gastos»: enciende el interruptor con la ventana y el monto de esos gastos. */
function BotonMostrarNoBancarios({
  mostrar,
  onMostrar,
}: {
  mostrar: NonNullable<AvisoExcluidos["mostrar"]>;
  onMostrar: (m: NonNullable<AvisoExcluidos["mostrar"]>) => void;
}) {
  return (
    <button
      type="button"
      className="cursor-pointer font-medium text-brand-600 underline underline-offset-2 hover:no-underline"
      onClick={() => onMostrar(mostrar)}
    >
      {BOTON_MOSTRAR_NO_BANCARIOS}
    </button>
  );
}

/**
 * Interruptor «Incluir gastos en efectivo y otros medios» (6-oct-2026, API
 * 0.0.63): apagado por default; encendido, la lista trae también los gastos
 * en efectivo o con dinero personal (nunca bodega), después de los del banco.
 * Solo se monta cuando el API demostró que lo sabe hacer.
 */
export function InterruptorNoBancarios({
  activo,
  onCambiar,
  disabled = false,
}: {
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <label className="flex w-fit cursor-pointer items-center gap-2 text-xs">
        <Switch size="sm" checked={activo} disabled={disabled} onCheckedChange={(c) => onCambiar(c)} />
        <span>{ETIQUETA_INCLUIR_NO_BANCARIOS}</span>
      </label>
      {activo && <p className="text-[11px] text-muted-foreground">{AYUDA_INCLUIR_NO_BANCARIOS}</p>}
    </div>
  );
}

/** Insignia del medio de un candidato que NO pasó por el banco («Efectivo»); nada con uno bancario o un API previo. */
export function BadgeMedioCandidato({ candidato }: { candidato: GastoCandidato }) {
  if (!esCandidatoNoBancario(candidato)) return null;
  return (
    <Badge
      variant="outline"
      className="h-4 shrink-0 border-amber-500/40 bg-amber-500/10 px-1.5 text-[10px] text-amber-700 dark:text-amber-300"
      title={tituloBadgeCandidatoNoBancario(candidato.medio_pago)}
    >
      {etiquetaMedioNoBancario(candidato.medio_pago)}
    </Badge>
  );
}

const CLASE_TONO_JUSTIFICACION: Record<TonoJustificacion, string> = {
  neutro: "text-muted-foreground",
  ambar: "text-amber-700 dark:text-amber-300",
  rojo: "text-destructive",
};

/**
 * «¿Por qué se vincula un gasto en efectivo a este cargo?» (obligatoria, 10 a
 * 300 caracteres): aparece al marcar un gasto que no pasó por el banco. La
 * razón queda anotada en el cargo y en el gasto; el medio de pago no cambia.
 */
export function CampoJustificacion({
  id,
  etiqueta,
  valor,
  onCambiar,
  disabled = false,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambiar: (valor: string) => void;
  disabled?: boolean;
}) {
  const estado = estadoJustificacion(valor);
  return (
    <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5">
      <Label htmlFor={id} className="text-xs leading-snug">
        {etiqueta}
      </Label>
      <Textarea
        id={id}
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        placeholder={PLACEHOLDER_JUSTIFICACION}
        maxLength={JUSTIFICACION_MAX}
        rows={2}
        required
        disabled={disabled}
        aria-describedby={`${id}-ayuda ${id}-estado`}
        className="min-h-14 bg-background text-sm"
      />
      <p id={`${id}-ayuda`} className="text-[11px] text-muted-foreground">
        {AYUDA_JUSTIFICACION}
      </p>
      <p id={`${id}-estado`} className={cn("text-[11px]", CLASE_TONO_JUSTIFICACION[estado.tono])}>
        {estado.texto}
      </p>
    </div>
  );
}

type Carga = { clave: string; r: ActionResult<GastosCandidatosResponse> };

type EstadoSugerencia =
  | { tipo: "nada" }
  | { tipo: "cargando" }
  | { tipo: "listo"; data: SugerenciaConciliacion };

const CLASE_TONO: Record<TonoSumaLote, string> = {
  verde: "text-emerald-600 dark:text-emerald-400",
  ambar: "text-amber-600 dark:text-amber-400",
  rojo: "text-destructive",
  neutro: "text-muted-foreground",
};

const sinConexion = (err: unknown) => ({
  ok: false as const,
  error: err instanceof Error && err.message ? err.message : MSG_SIN_CONEXION,
});

/** Copia al portapapeles; false si el navegador no lo permite (sin https, sin permiso). */
async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/**
 * La liga quedó pero la razón NO se escribió en las notas
 * (`vinculo_no_bancario.notas_anotadas: false`, revisión 6-oct-2026): aviso
 * ámbar que no se va solo, con la razón tecleada y «Copiar la razón». Al
 * copiar el aviso se queda abierto (la razón sigue a la vista).
 */
function avisarRazonNoAnotada(aviso: AvisoRazonNoAnotada) {
  toast.warning(aviso.titulo, {
    description: aviso.descripcion,
    duration: Infinity,
    action: {
      label: BOTON_COPIAR_RAZON,
      onClick: (e) => {
        e.preventDefault();
        void copiarAlPortapapeles(aviso.razon).then((ok) =>
          ok ? toast.success(MSG_RAZON_COPIADA) : toast.error(MSG_RAZON_NO_COPIADA),
        );
      },
    },
  });
}

/**
 * El alta de gasto se carga SOLO al llegar al paso «crear» (12-oct-2026): la
 * bandeja de Conciliación no la necesita (es el formulario completo de Gastos
 * con sus server actions) y así las pruebas que renderizan la fila tampoco
 * cargan esos módulos. Sin SSR: el paso «crear» solo existe tras un clic.
 */
const ExpenseCreateDialog = dynamic(
  () =>
    import("@/components/admin/expenses/expense-create-dialog").then((m) => m.ExpenseCreateDialog),
  { ssr: false },
);

/**
 * «Corregir la fecha del gasto» (14-oct-2026, API 0.0.76): el diálogo
 * anidado del botón «Fecha» de un renglón. Se MONTA solo al pulsarlo (sin
 * SSR) dentro del árbol de este diálogo (Base UI apila los diálogos por
 * contexto: Esc cierra solo el de arriba); su chunk se PRECARGA al abrir
 * «Vincular gasto» (`precargarCorregirFecha`, revisión del 14-oct-2026: sin
 * eso el primer clic en una red lenta no pintaba nada y un Esc en ese lapso
 * cerraba «Vincular gasto» con lo marcado).
 */
const CorregirFechaGastoDialog = dynamic(
  () =>
    import("@/components/admin/conciliacion/corregir-fecha-gasto-dialog").then(
      (m) => m.CorregirFechaGastoDialog,
    ),
  { ssr: false },
);

/** Baja el chunk del diálogo anidado antes del primer clic (el bundler lo comparte con `dynamic`). */
const precargarCorregirFecha = () => import("@/components/admin/conciliacion/corregir-fecha-gasto-dialog");

/** Lectura de los posibles duplicados del paso «crear» (misma forma que `Carga`). */
type CargaDuplicados =
  | { estado: "cargando" }
  | { estado: "listo"; r: ActionResult<GastosCandidatosResponse> };

function SelectorGastos({
  movimiento,
  gastos,
  conIa,
  catalogosGasto,
  onCerrar,
}: {
  movimiento: MovimientoBancario;
  gastos: SearchableSelectOption[];
  conIa: boolean;
  catalogosGasto: CatalogosGastoDesdeCargo | null;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const idBuscar = useId();
  const idJustificacion = useId();
  const [pending, start] = useTransition();

  // Buscador: lo tecleado y, 300 ms después, lo que viaja al servidor.
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [dias, setDias] = useState(VENTANA_CARGO_DIAS);
  const [recarga, setRecarga] = useState(0);
  const [carga, setCarga] = useState<Carga | null>(null);
  // Moneda de la CUENTA del cargo: no cambia entre búsquedas, así que se
  // conserva mientras llega la siguiente (las casillas vetadas no parpadean).
  const [monedaCuenta, setMonedaCuenta] = useState<string | null>(null);
  // «Factura 7360» del concepto del cargo (13-oct-2026, API 0.0.75): tampoco
  // cambia entre búsquedas; el renglón «★ Su folio coincide…» de un gasto
  // MARCADO no parpadea mientras llega la siguiente respuesta.
  const [facturaCargo, setFacturaCargo] = useState<string | null>(null);
  // La misma moneda para los callbacks asíncronos (la IA contesta cuando
  // quiera): sin ella la preselección no conocía la cuenta (revisión 2-oct).
  const monedaRef = useRef<string | null>(null);
  // Turno del pedido: una respuesta vieja (búsqueda anterior) jamás pisa a
  // la nueva.
  const pedidoRef = useRef(0);
  // El API no sabe de lotes (respaldo: lista precargada, un solo gasto): el
  // aviso dice POR QUÉ (falta el API o falta la migración de la BD).
  const [avisoSinLote, setAvisoSinLote] = useState<string | null>(null);
  // Fichas MARCADAS, en el orden en que se marcaron (suben al principio
  // aunque no coincidan con la búsqueda).
  const [marcados, setMarcados] = useState<GastoCandidato[]>([]);
  // Respaldo: un solo gasto en el selector de siempre.
  const [seleccionUnica, setSeleccionUnica] = useState("");
  const [sug, setSug] = useState<EstadoSugerencia>(conIa ? { tipo: "cargando" } : { tipo: "nada" });
  // Gastos en EFECTIVO u otro medio no bancario (6-oct-2026, API 0.0.63): el
  // interruptor arranca APAGADO y solo aparece cuando el API demostró que lo
  // sabe hacer (`apiOfreceNoBancarios`, pegajoso). Vincular uno exige la
  // justificación (no cambia el medio de pago ni la caja del piloto).
  const [incluirNoBancarios, setIncluirNoBancarios] = useState(false);
  const [apiNoBancarios, setApiNoBancarios] = useState(false);
  // Compras en DÓLARES contra el T.C. oficial (13-oct-2026, API 0.0.75):
  // capacidad PEGAJOSA (la raíz `tc_oficial` viaja siempre desde ese API).
  // Solo entonces, y en una cuenta en pesos, cambian el placeholder y la nota.
  const [apiUsd, setApiUsd] = useState(false);
  const [textoJustificacion, setTextoJustificacion] = useState("");
  // La búsqueda que puso el interruptor (o «Mostrar estos gastos») y la de
  // antes: apagarlo la devuelve si nadie la tocó.
  const busquedaAutoRef = useRef<BusquedaPuestaPorInterruptor | null>(null);
  // «¿No está el gasto? Créalo» (12-oct-2026): paso previo con los posibles
  // duplicados, el veredicto de la IA y la confirmación explícita; luego el
  // alta prellenada (anidada) y, al guardar, la liga con este cargo.
  const [paso, setPaso] = useState<"lista" | "crear">("lista");
  const [confirmado, setConfirmado] = useState(false);
  const [dup, setDup] = useState<CargaDuplicados | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);
  // «Fecha» del renglón (14-oct-2026, API 0.0.76): el gasto cuya fecha del
  // pago se está corrigiendo (diálogo anidado) y las fechas que el API ya
  // guardó (id ⇒ {fecha, las que reemplaza}). El mapa corrige las filas
  // pintadas con una fecha YA reemplazada (los marcados y el sugerido de la
  // IA se pintan con su copia guardada; una respuesta pudo venir en camino)
  // sin volver a pedir la lista —`setRecarga` escondería los no marcados
  // mientras carga— y cede ante una lectura NUEVA del servidor.
  const [editandoFecha, setEditandoFecha] = useState<GastoCandidato | null>(null);
  const [fechasCorregidas, setFechasCorregidas] = useState<FechasCorregidas>({});
  // La página NO se repinta mientras este diálogo sigue abierto (revisión del
  // 14-oct-2026): la action ya no revalida y aquí se anota que algo cambió;
  // al CERRAR (desmontar) se hace UN `router.refresh()` (motivo del cargo,
  // «Gastos sin banco»). Con el buscador de la tabla filtrando por motivo
  // («sin candidato»), repintar a medio camino sacaba la fila del cargo y
  // desmontaba este diálogo con lo marcado, la búsqueda y la sugerencia.
  const montadoRef = useRef(false);
  const refrescarAlCerrarRef = useRef(false);
  // El router más reciente para la limpieza (el efecto de abajo corre UNA vez).
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  useEffect(() => {
    montadoRef.current = true;
    // El chunk del diálogo anidado baja YA (en paralelo con los candidatos).
    void precargarCorregirFecha().catch(() => undefined);
    return () => {
      montadoRef.current = false;
      if (refrescarAlCerrarRef.current) {
        refrescarAlCerrarRef.current = false;
        routerRef.current.refresh();
      }
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setBusqueda(busquedaParaApi(texto)), DEBOUNCE_BUSQUEDA_MS);
    return () => clearTimeout(t);
  }, [texto]);

  const clave = `${dias}|${busqueda}|${recarga}|${incluirNoBancarios ? "nb" : ""}`;
  useEffect(() => {
    const turno = ++pedidoRef.current;
    void gastosCandidatosAction(movimiento.id, {
      q: busqueda,
      dias,
      incluir_no_bancarios: incluirNoBancarios,
    })
      .catch(sinConexion)
      .then((r) => {
        if (turno !== pedidoRef.current) return;
        if (r.ok && r.data) {
          monedaRef.current = r.data.movimiento.moneda ?? null;
          setMonedaCuenta(monedaRef.current);
          if (r.data.factura_concepto?.texto) setFacturaCargo(r.data.factura_concepto.texto);
          // El API sabe incluir gastos en efectivo: aparece el interruptor.
          if (apiOfreceNoBancarios(r.data)) setApiNoBancarios(true);
          // El API compara las compras en dólares contra el T.C. oficial.
          if (apiCruzaConOficial(r.data)) setApiUsd(true);
        }
        setCarga({ clave, r });
      });
    return () => {
      pedidoRef.current += 1;
    };
  }, [movimiento.id, busqueda, dias, incluirNoBancarios, clave]);

  const cargando = carga === null || carga.clave !== clave;
  const respuesta = !cargando && carga ? carga.r : null;
  const respaldoPorBusqueda = respuesta !== null && !respuesta.ok && esApiSinLote(respuesta);
  const modoRespaldo = avisoSinLote != null || respaldoPorBusqueda;
  const avisoRespaldo = avisoSinLote ?? mensajeApiSinLote(respaldoPorBusqueda ? respuesta : null);
  const data = respuesta?.ok ? (respuesta.data ?? null) : null;
  const errorBusqueda =
    respuesta && !respuesta.ok && !modoRespaldo ? mensajeErrorBusquedaGastos(respuesta) : null;

  const sugerencia = sug.tipo === "listo" ? sug.data : null;
  const sugerido = fichaSugerida(sugerencia);
  const resultados = useMemo(() => data?.candidatos ?? [], [data]);
  // El concepto del cargo cita una factura (API 0.0.75): qué dice el banco,
  // cuántos candidatos la tienen (★) y los gastos con esa factura que NO
  // salen aquí. Es una SEÑAL: nada se marca solo por la factura.
  const facturaConcepto = data?.factura_concepto ?? null;
  // `resultados` es la lista YA filtrada por la búsqueda: con una activa el
  // cuadro no puede afirmar «ningún gasto la tiene capturada» (3-dic-2026).
  const avisoFactura = facturaConcepto
    ? avisoFacturaEnCandidatos(facturaConcepto, resultados, { conBusqueda: busqueda.trim() !== "" })
    : null;
  const textoFactura = facturaConcepto?.texto ?? facturaCargo;
  // En una cuenta en pesos el API también ofrece las compras en dólares
  // (con su T.C. contra el oficial del día del cargo).
  const cruzaUsd = apiUsd && monedaCuenta === "MXN";
  // Revisión del lote 2 (14-oct-2026): la LECTURA del oficial falló (≠ «sin
  // dato»): aviso ámbar y el buscador no promete la búsqueda en pesos.
  const avisoSinTc = cruzaUsd ? avisoTcSinLectura(data) : null;
  // UN gasto en dólares marcado lejos del oficial: aviso ámbar y el botón
  // dice «Vincular de todos modos» (NO bloquea: liga como siempre).
  const avisoCruzado = avisoVincularCruzado(marcados);
  const filas = useMemo(
    () =>
      conFechasCorregidas(
        listaConMarcadosPrimero(conSugeridoAlFrente(resultados, sugerido), marcados),
        fechasCorregidas,
      ),
    [resultados, sugerido, marcados, fechasCorregidas],
  );
  const estado = estadoBuscadorGastos({
    cargando,
    error: errorBusqueda,
    q: busqueda,
    resultados: resultados.length,
    truncado: data?.truncado ?? false,
    dias,
    incluyeNoBancarios: incluirNoBancarios,
    montoCargo: movimiento.monto,
  });
  // El campo «¿Por qué…?» aparece con un gasto no bancario marcado y el
  // botón «Vincular» espera a que la justificación sea válida.
  const hayNoBancarios = hayNoBancariosMarcados(marcados);
  const faltaJustificacion = hayNoBancarios && !estadoJustificacion(textoJustificacion).valida;
  const suma = textoSumaLote(
    estadoLoteCargo({ montoCargo: movimiento.monto, monedaCuenta, gastos: marcados }),
  );
  const motivo = motivoPendienteDe(movimiento);
  const notaSugerido =
    sugerido && !modoRespaldo
      ? textoSugeridoSinMarcar(
          marcados.some((m) => m.id === sugerido.id),
          marcados.length > 0,
        )
      : null;

  /** La IA PROPONE: marca ★ su gasto (y lo preselecciona si no había nada marcado); nunca liga sola. */
  const consultarIa = useCallback(() => {
    void sugerirMovimientoAction(movimiento.id)
      .catch(sinConexion)
      .then((r) => {
        if (!r.ok || !r.data) {
          const t = textoErrorSugerencia(r);
          toast.error(t.titulo, t.descripcion ? { description: t.descripcion } : undefined);
          setSug({ tipo: "nada" });
          return;
        }
        const s = r.data;
        setSug({ tipo: "listo", data: s });
        const ficha = fichaSugerida(s);
        if (!ficha) return;
        // Se preselecciona SOLO si no había nada marcado; si no, solo lleva ★.
        setSeleccionUnica((prev) => prev || ficha.id);
        setMarcados((prev) => marcadosTrasSugerencia(prev, ficha, monedaRef.current));
      });
  }, [movimiento.id]);

  // «Sugerir con IA» desde el menú: se pide UNA vez al abrir.
  const iaPendienteRef = useRef(conIa);
  useEffect(() => {
    if (!iaPendienteRef.current) return;
    iaPendienteRef.current = false;
    consultarIa();
  }, [consultarIa]);

  const pedirIa = () => {
    setSug({ tipo: "cargando" });
    consultarIa();
  };

  /** Lo que viaja ya, sin esperar el debounce (y el input dice lo mismo). */
  const ponerBusqueda = (q: string) => {
    setTexto(q);
    setBusqueda(q);
  };

  /**
   * Encenderlo SIN búsqueda busca el monto del cargo: la lista se corta en
   * 100 y el efectivo va detrás de los del banco (sin el monto, podía ni
   * salir). Apagarlo devuelve la búsqueda de antes si nadie la tocó y
   * desmarca los gastos no bancarios (ya no están en la lista), y lo dice.
   */
  const cambiarNoBancarios = (activo: boolean) => {
    setIncluirNoBancarios(activo);
    const b = busquedaAlCambiarNoBancarios({
      activo,
      texto,
      montoCargo: movimiento.monto,
      auto: busquedaAutoRef.current,
    });
    busquedaAutoRef.current = b.auto;
    if (b.q !== busquedaParaApi(texto)) ponerBusqueda(b.q);
    if (activo) return;
    const quitados = marcados.filter((m) => esCandidatoNoBancario(m)).length;
    if (quitados === 0) return;
    setMarcados((prev) => marcadosSinNoBancarios(prev));
    toast.info(textoDesmarcadosNoBancarios(quitados));
  };

  /** «Mostrar estos gastos» (bajo el vacío): enciende el interruptor y los busca por su monto. */
  const mostrarNoBancarios = (m: NonNullable<AvisoExcluidos["mostrar"]>) => {
    setApiNoBancarios(true);
    setIncluirNoBancarios(true);
    if (m.dias > dias) setDias(m.dias);
    const q = busquedaParaMostrarNoBancarios(busqueda, m.monto);
    busquedaAutoRef.current = q !== busqueda ? { puesta: q, previa: busqueda } : null;
    if (q !== busqueda) ponerBusqueda(q);
  };

  const alternar = (c: GastoCandidato) => {
    const yaMarcado = marcados.some((m) => m.id === c.id);
    if (!yaMarcado && marcados.length >= MAX_GASTOS_LOTE) {
      toast.error(MSG_TOPE_GASTOS_LOTE);
      return;
    }
    setMarcados((prev) =>
      yaMarcado ? prev.filter((m) => m.id !== c.id) : prev.some((m) => m.id === c.id) ? prev : [...prev, c],
    );
  };

  const etiquetaDe = (id: string) => {
    const f = marcados.find((m) => m.id === id) ?? resultados.find((m) => m.id === id);
    return f ? etiquetaCandidatoGasto(fichaCandidatoGasto(conFechaCorregida(f, fechasCorregidas))) : null;
  };

  // ===== «Fecha» del renglón (14-oct-2026, API 0.0.76) =====
  // La fecha del gasto es la del PAGO (decisión del 13-oct-2026). Guardar NO
  // liga (el API no corre el auto-cruce): liga la persona con «Vincular».
  /** `fecha` es la vigente del gasto; `vista` (la que pintaba el renglón) ya no lo es. */
  const ponerFecha = useCallback((id: string, fecha: string, vista?: string | null) => {
    setFechasCorregidas((prev) => registrarFechaCorregida(prev, id, fecha, vista));
  }, []);
  /**
   * Algo cambió en el servidor: con «Vincular gasto» abierto, se refresca la
   * página AL CERRAR (y, si hace falta, se vuelve a pedir la lista); ya
   * cerrado (el «Deshacer» del aviso vive 10 s más), se refresca de una vez.
   */
  const ponerAlDia = (recargarLista = false) => {
    if (!montadoRef.current) {
      router.refresh();
      return;
    }
    refrescarAlCerrarRef.current = true;
    if (recargarLista) setRecarga((n) => n + 1);
  };
  /** «Deshacer» del aviso: regresa la fecha anterior (con confirmar: el API ya la había aceptado). */
  const deshacerFecha = (r: CambioFechaGasto) => {
    void corregirFechaGastoAction(r.id, { fecha: r.fecha_anterior, fechaAnterior: r.fecha_gasto, confirmar: true })
      .catch(sinConexion)
      .then((res) => {
        const d = resultadoCorregirFecha(res);
        if (d.tipo === "ok") {
          ponerFecha(d.data.id, d.data.fecha_gasto, d.data.fecha_anterior);
          toast.success(toastFechaRestaurada(d.data));
          ponerAlDia();
          return;
        }
        if (d.tipo === "incierto") {
          // No se sabe si se deshizo: lo dice así y la lista se vuelve a pedir.
          toast.error(TITULO_DESHACER_INCIERTO, { description: MSG_DESHACER_INCIERTO });
          ponerAlDia(true);
          return;
        }
        // Alguien la cambió en esos segundos: el renglón pinta la VIGENTE.
        if (d.tipo === "fecha_vigente") ponerFecha(r.id, d.fecha, r.fecha_gasto);
        // Se borró o se concilió: sale de lo marcado y la lista se vuelve a
        // pedir (lo que dice el texto, «la lista se actualizó», es cierto).
        if (d.tipo === "no_existe") {
          setMarcados((prev) => prev.filter((m) => m.id !== r.id));
          ponerAlDia(true);
        }
        // Si el API lo bloquea (otro mes, alguien la cambió), dice por qué.
        toast.error(TITULO_NO_SE_DESHIZO, { description: mensajeErrorFechaGasto(res) });
      });
  };
  const trasCorregirFecha = (r: CambioFechaGasto) => {
    setEditandoFecha(null);
    ponerFecha(r.id, r.fecha_gasto, r.fecha_anterior);
    if (r.cambio) refrescarAlCerrarRef.current = true;
    const t = toastFechaCorregida(r);
    toast.success(t.titulo, {
      description: t.descripcion,
      duration: 10000,
      action: r.cambio ? { label: BOTON_DESHACER_FECHA, onClick: () => deshacerFecha(r) } : undefined,
    });
  };
  /**
   * El gasto salió de la lista (404: se borró; 409 FECHA_GASTO_YA_CONCILIADO:
   * alguien lo ligó a un cargo mientras tanto): se desmarca y se vuelve a
   * pedir la lista; al cerrar, la página se pone al día.
   */
  const gastoYaNoExiste = (id: string, texto: string) => {
    setEditandoFecha(null);
    setMarcados((prev) => prev.filter((m) => m.id !== id));
    toast.error(texto);
    setRecarga((n) => n + 1);
    refrescarAlCerrarRef.current = true;
  };
  /** No se sabe si la fecha se guardó (red, 5xx): la lista se vuelve a pedir para pintar la VIGENTE. */
  const recargarTrasIncierto = () => {
    setRecarga((n) => n + 1);
    refrescarAlCerrarRef.current = true;
  };

  const tras = (r: ActionResult<MovimientoBancario>, justificacion?: string) => {
    if (r.ok) {
      // Con justificación, lo que el API CONFIRMÓ de las notas
      // (`vinculo_no_bancario.notas_anotadas`): anotada ⇒ el toast lo dice;
      // no anotada ⇒ además, el aviso ámbar con la razón para volver a
      // escribirla (la liga sí quedó).
      const t = toastsTrasVincular(toastVinculoGastos(r.data), justificacion, r.data?.vinculo_no_bancario);
      toast.success(t.exito.titulo, t.exito.descripcion ? { description: t.exito.descripcion } : undefined);
      if (t.aviso) avisarRazonNoAnotada(t.aviso);
      onCerrar();
      return;
    }
    const e = mensajeErrorVincularGastos(r, etiquetaDe);
    toast.error(e.titulo, e.descripcion ? { description: e.descripcion } : undefined);
    const noBancarios = e.noBancarios ?? [];
    if (noBancarios.length > 0) {
      // 400 JUSTIFICACION_REQUERIDA: el API dijo cuáles no son bancarios; se
      // marcan así y aparece el campo «¿Por qué…?».
      setMarcados((prev) => marcadosConNoBancarios(prev, noBancarios));
    }
    if (e.apiSinLote) {
      // El API no sabe de lotes: queda el camino de siempre (un gasto).
      setAvisoSinLote(e.titulo);
      return;
    }
    if (e.recargar) {
      onCerrar();
      router.refresh();
      return;
    }
    // Rechazo legítimo (no cuadra, ya cubierto…): los faltantes pudieron
    // cambiar; se vuelve a pedir la lista sin perder lo marcado.
    setRecarga((n) => n + 1);
  };

  const vincular = () => {
    // Las vetadas (otra moneda, cruzado) NUNCA viajan dentro de un lote.
    const ids = idsParaVincular(marcados, monedaCuenta);
    // …y tampoco se quitan en silencio: el botón dice «Vincular 3 gastos» y
    // se ligan 3 o nada (lo que ve el operador es lo que se liga).
    const vetados = textoVetadosAlVincular(marcados, monedaCuenta);
    if (vetados) {
      toast.error(vetados);
      return;
    }
    if (ids.length === 0) {
      toast.error(MSG_ELIGE_UN_GASTO);
      return;
    }
    // Un gasto que no pasó por el banco viaja SOLO con su justificación; sin
    // uno marcado no viaja nada nuevo (el cuerpo de siempre).
    const justificacion = justificacionParaEnviar(marcados, textoJustificacion) ?? undefined;
    if (hayNoBancariosMarcados(marcados) && !justificacion) {
      toast.error(MSG_FALTA_JUSTIFICACION);
      return;
    }
    start(async () => {
      const r =
        ids.length >= 2
          ? await linkMovimientoGastosAction(movimiento.id, ids, { justificacion }).catch(sinConexion)
          : await linkMovimientoAction(movimiento.id, ids[0], { justificacion }).catch(sinConexion);
      tras(r, justificacion);
    });
  };

  const vincularUno = () => {
    if (!seleccionUnica) {
      toast.error(MSG_ELIGE_UN_GASTO);
      return;
    }
    start(async () => {
      const r = await linkMovimientoAction(movimiento.id, seleccionUnica).catch(sinConexion);
      tras(r);
    });
  };

  const opcionesRespaldo = useMemo(
    () => opcionesRespaldoVincular(gastos, sugerencia),
    [gastos, sugerencia],
  );

  // ===== «¿No está el gasto? Créalo» (12-oct-2026) =====
  // Regla PURA en `lib/admin/gasto-desde-cargo.ts`. Los posibles duplicados
  // son los candidatos del MISMO monto en ±120 días, también en efectivo y
  // con los `excluidos` (ya conciliados, etc.) explicados debajo; la IA es la
  // misma `sugerir` del cargo (gasta créditos: se pide al entrar, una vez).
  const cargarDuplicados = () => {
    setDup({ estado: "cargando" });
    const monto = Math.abs(Number(movimiento.monto)).toFixed(2);
    const pedir = (incluir: boolean) =>
      gastosCandidatosAction(movimiento.id, {
        q: monto,
        dias: DIAS_DUPLICADOS,
        incluir_no_bancarios: incluir,
      }).catch(sinConexion);
    void pedir(true).then(async (r) => {
      // Un API que todavía no sabe de efectivo: se repite sin el interruptor.
      const final =
        !r.ok && "code" in r && r.code === "API_SIN_NO_BANCARIOS" ? await pedir(false) : r;
      setDup({ estado: "listo", r: final });
    });
  };
  const abrirCrear = () => {
    setPaso("crear");
    setConfirmado(false);
    if (sug.tipo === "nada") pedirIa();
    if (dup === null) cargarDuplicados();
  };
  const dupResp = dup?.estado === "listo" ? dup.r : null;
  const dupData = dupResp?.ok ? (dupResp.data ?? null) : null;
  const dupError = dupResp && !dupResp.ok ? mensajeErrorBusquedaGastos(dupResp) : null;
  const buscandoDuplicados = paso === "crear" && (dup === null || dup.estado === "cargando");
  const veredicto: VeredictoIa = veredictoIa(
    sug.tipo === "listo" ? sug.data : sug.tipo === "cargando" ? undefined : null,
    sug.tipo === "cargando",
  );
  const duplicados = useMemo(
    () =>
      // La ficha que propone la IA va al frente (aunque no sea del mismo monto).
      conSugeridoAlFrente(duplicadosDeRespuesta(dupData, movimiento.monto).duplicados, sugerido),
    [dupData, movimiento.monto, sugerido],
  );
  const avisosDuplicados = useMemo(
    () =>
      textoExcluidosCandidatos(dupData?.excluidos, movimiento.monto, {
        monedaCuenta,
        dias: DIAS_DUPLICADOS,
        montoBuscado: dupData?.excluidos_monto,
        incluyeNoBancarios: true,
        fechaCargo: movimiento.fecha,
      }),
    [dupData, movimiento.monto, movimiento.fecha, monedaCuenta],
  );
  const prefill = useMemo(
    () => prefillGastoDesdeCargo(movimiento, monedaCuenta),
    [movimiento, monedaCuenta],
  );
  const crear = () => {
    if (!puedeCrear({ confirmado, buscandoDuplicados })) return;
    setCrearAbierto(true);
  };
  /** El gasto YA quedó: se liga con este cargo (en efectivo exige justificación: no se liga solo). */
  const trasCrear = (g: Gasto) => {
    setCrearAbierto(false);
    if (esMedioNoBancario(g.medio_pago)) {
      const t = textoTrasCrear(false, MOTIVO_NO_BANCARIO_SIN_VINCULO);
      toast.warning(t.titulo, { description: t.descripcion, duration: 12000 });
      onCerrar();
      router.refresh();
      return;
    }
    start(async () => {
      const r = await linkMovimientoAction(movimiento.id, g.id).catch(sinConexion);
      if (r.ok) {
        toast.success(textoTrasCrear(true).titulo);
      } else {
        const t = textoTrasCrear(false, mensajeErrorVincularGastos(r, etiquetaDe).titulo);
        toast.warning(t.titulo, { description: t.descripcion, duration: 12000 });
      }
      onCerrar();
      router.refresh();
    });
  };

  if (paso === "crear") {
    return (
      <>
        <PasoCrearGasto
          movimiento={movimiento}
          monedaCuenta={monedaCuenta}
          cargando={buscandoDuplicados}
          error={dupError}
          duplicados={duplicados}
          avisos={avisosDuplicados}
          ia={veredicto}
          confirmado={confirmado}
          onConfirmado={setConfirmado}
          disabled={pending}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setPaso("lista")} disabled={pending}>
            {BOTON_VOLVER}
          </Button>
          <Button
            onClick={crear}
            disabled={pending || !puedeCrear({ confirmado, buscandoDuplicados })}
            title={buscandoDuplicados ? TEXTO_BUSCANDO_DUPLICADOS : undefined}
          >
            {botonCrear(veredicto)}
          </Button>
        </DialogFooter>
        {/* El alta de siempre, en modo controlado y ANIDADA (Base UI apila
            diálogos): prellenada con el cargo; al guardar, `trasCrear` liga. */}
        {catalogosGasto && (
          <ExpenseCreateDialog
            aircraft={catalogosGasto.aircraft}
            providers={catalogosGasto.providers}
            abierto={crearAbierto}
            onAbiertoChange={setCrearAbierto}
            prefill={prefill}
            titulo={TITULO_CREAR_DESDE_CARGO}
            contexto={textoContextoCrear(movimiento, monedaCuenta)}
            onCreado={trasCrear}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {motivo && (
          <p className="text-xs text-muted-foreground" title={motivo.detalle}>
            {textoMotivoPendienteDialogo(motivo.etiqueta)}
          </p>
        )}

        {modoRespaldo ? (
          <div className="space-y-1.5">
            <p className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5 text-xs text-amber-700 dark:text-amber-300">
              {avisoRespaldo}
            </p>
            <SearchableSelect
              options={opcionesRespaldo}
              value={seleccionUnica}
              onChange={setSeleccionUnica}
              placeholder={PLACEHOLDER_BUSCAR_GASTO}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Label htmlFor={idBuscar}>{etiquetaListaCandidatos(dias)}</Label>
              {dias < VENTANA_AMPLIADA_DIAS && (
                <button
                  type="button"
                  className="cursor-pointer text-xs text-brand-600 underline-offset-2 hover:underline"
                  onClick={() => setDias(VENTANA_AMPLIADA_DIAS)}
                >
                  {textoAmpliarVentana(VENTANA_AMPLIADA_DIAS)}
                </button>
              )}
            </div>
            <Input
              id={idBuscar}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={
                cruzaUsd
                  ? avisoSinTc
                    ? PLACEHOLDER_BUSCAR_GASTO_SIN_TC
                    : PLACEHOLDER_BUSCAR_GASTO_CON_USD
                  : PLACEHOLDER_BUSCAR_GASTO
              }
              maxLength={LARGO_MAX_BUSQUEDA}
              autoComplete="off"
            />
            {avisoSinTc && (
              <p
                className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5 text-xs text-amber-700 dark:text-amber-300"
                role="alert"
                data-aviso="tc-sin-lectura"
              >
                {avisoSinTc}
              </p>
            )}
            {/* Gastos en efectivo y otros medios (6-oct-2026): solo con un API
                que lo sabe hacer (o ya encendido, para poder apagarlo). */}
            {(apiNoBancarios || incluirNoBancarios) && (
              <InterruptorNoBancarios
                activo={incluirNoBancarios}
                onCambiar={cambiarNoBancarios}
                disabled={pending}
              />
            )}
            {facturaConcepto && avisoFactura && (
              <div
                data-factura-concepto=""
                className="space-y-1 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <p className="text-muted-foreground">{avisoFactura.encabezado}</p>
                {avisoFactura.coincidentes && (
                  <p className="font-medium text-emerald-600 dark:text-emerald-400">{avisoFactura.coincidentes}</p>
                )}
                {avisoFactura.otrosTitulo && (
                  <>
                    <p className="text-amber-700 dark:text-amber-300">{avisoFactura.otrosTitulo}</p>
                    {/* La MISMA frase de los excluidos: dice con qué cargo ya
                        está conciliado (posible pago doble o liga equivocada). */}
                    <VacioCandidatos
                      texto={null}
                      avisos={textoExcluidosCandidatos(facturaConcepto.otros_gastos, movimiento.monto, {
                        monedaCuenta,
                        dias,
                        incluyeNoBancarios: incluirNoBancarios,
                        fechaCargo: movimiento.fecha,
                      })}
                      onMostrarNoBancarios={mostrarNoBancarios}
                    />
                  </>
                )}
                {avisoFactura.sinCaptura && <p className="text-muted-foreground">{avisoFactura.sinCaptura}</p>}
              </div>
            )}
            <div className="max-h-72 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {filas
                .filter((c) => estado.tipo === "lista" || marcados.some((m) => m.id === c.id))
                .map((c) => {
                  const marcado = marcados.some((m) => m.id === c.id);
                  const bloqueo = bloqueoDeFila(c, monedaCuenta, marcados);
                  const ficha = fichaCandidatoGasto(c);
                  // Un cruzado (USD contra la cuenta en pesos) lleva su T.C.
                  // contra el oficial en una 3.ª línea propia (sin recortar).
                  const lineaTc = lineaTcCandidato(c);
                  const optsDesc = lineaTc ? { sinTc: true } : undefined;
                  const desc = descripcionCandidatoGasto(ficha, optsDesc);
                  // El title del <span> tapa el del <label>: el tooltip de la
                  // descripción repite el MOTIVO del veto y lleva el folio entero.
                  const tituloDesc = tituloDescripcionCandidatoGasto(ficha, bloqueo, optsDesc);
                  const esSugerido = c.id === sugerido?.id;
                  // Su folio es el número que dice el concepto del banco
                  // (API 0.0.75): ★ y su renglón, NUNCA una marca.
                  const coincide = c.coincide_factura === true;
                  // «Fecha» (14-oct-2026): solo gastos bancarios con fecha
                  // legible; el aviso bajo un MARCADO cuya fecha está a más
                  // de 3 días del cargo invita a corregirla.
                  const puedeFecha = puedeCorregirFechaDeCandidato(c);
                  const nudge = marcado ? nudgeFechaMarcado(c, movimiento.fecha) : null;
                  return (
                    <div key={c.id} data-candidato-gasto="">
                      <div className="flex items-start">
                        <label
                          title={bloqueo ?? undefined}
                          className={cn(
                            "flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-sm",
                            bloqueo ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-muted/50",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            disabled={bloqueo != null}
                            onChange={() => alternar(c)}
                            className="mt-0.5 h-4 w-4 cursor-pointer accent-brand-600 disabled:cursor-not-allowed"
                          />
                          <span className="min-w-0">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="block min-w-0 truncate font-medium">
                                {esSugerido || coincide ? "★ " : ""}
                                {etiquetaCandidatoGasto(ficha)}
                              </span>
                              {/* «Efectivo»: no pasó por el banco (pide justificación). */}
                              <BadgeMedioCandidato candidato={c} />
                            </span>
                            {/* La línea se recorta: completa (con el número de
                                factura entero y, si la casilla va apagada, el
                                motivo) en el tooltip. */}
                            {desc && (
                              <span
                                className="block truncate text-xs text-muted-foreground"
                                title={tituloDesc ?? undefined}
                              >
                                {desc}
                              </span>
                            )}
                            {/* «T.C. 17.06 · oficial 17.01 (+0.3 %)»: ámbar si
                                queda lejos del oficial o fuera de banda. */}
                            {lineaTc && (
                              <span
                                data-tc-cruce={lineaTc.tono}
                                className={cn(
                                  "block text-[11px]",
                                  lineaTc.tono === "ambar"
                                    ? "text-amber-700 dark:text-amber-400"
                                    : "text-muted-foreground",
                                )}
                                title={lineaTc.titulo}
                              >
                                {lineaTc.texto}
                              </span>
                            )}
                            {/* Cuenta del gasto ≠ la del cargo (API 0.0.100):
                                el cruce automático no los liga; a mano sí. */}
                            {(() => {
                              const aviso = avisoCuentaDistinta(c, movimiento.cuenta_bancaria_id);
                              return aviso ? (
                                <span
                                  data-cuenta-distinta=""
                                  className="block text-[11px] text-amber-700 dark:text-amber-400"
                                >
                                  {aviso}
                                </span>
                              ) : null;
                            })()}
                            {coincide && textoFactura && (
                              <span
                                className="block text-xs text-emerald-600 dark:text-emerald-400"
                                title={TITULO_COINCIDE_FACTURA}
                              >
                                {ETIQUETA_COINCIDE_FACTURA(textoFactura)}
                              </span>
                            )}
                            {esSugerido && (
                              <span className="block text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                {ETIQUETA_SUGERIDO}
                              </span>
                            )}
                          </span>
                        </label>
                        {/* Hermano de la etiqueta, nunca dentro: no marca la
                            casilla, no ensucia su nombre accesible y no hereda
                            el veto (opacity/title) de un renglón apagado. */}
                        {puedeFecha && (
                          <button
                            type="button"
                            data-fecha-pago=""
                            aria-haspopup="dialog"
                            aria-label={etiquetaBotonFecha(c)}
                            title={etiquetaBotonFecha(c)}
                            onClick={() => setEditandoFecha(c)}
                            disabled={pending}
                            className="mr-2 mt-1.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-600/10 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <CalendarDaysIcon className="h-4 w-4" aria-hidden />
                            {/* Visible también en el teléfono: la ayuda y el
                                aviso dicen «corrígela con «Fecha»». */}
                            <span>{BOTON_FECHA_FILA}</span>
                          </button>
                        )}
                      </div>
                      {nudge && (
                        <p
                          data-nudge-fecha=""
                          className="px-3 pb-2 pl-9 text-[11px] text-amber-700 dark:text-amber-300"
                        >
                          {nudge}
                        </p>
                      )}
                    </div>
                  );
                })}
              {estado.tipo === "cargando" ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">{estado.texto}</p>
              ) : estado.tipo === "error" ? (
                <div className="space-y-1 px-3 py-3 text-center text-xs">
                  <p className="text-amber-700 dark:text-amber-300">{estado.texto}</p>
                  <button
                    type="button"
                    className="cursor-pointer text-brand-600 underline underline-offset-2 hover:no-underline"
                    onClick={() => setRecarga((n) => n + 1)}
                  >
                    {BOTON_REINTENTAR}
                  </button>
                </div>
              ) : estado.tipo === "vacio_sin_q" || estado.tipo === "vacio_con_q" ? (
                // Debajo del vacío, POR QUÉ no salen los gastos del mismo
                // monto (`excluidos`, API 0.0.63; sin él, el vacío de siempre).
                <VacioCandidatos
                  texto={estado.texto}
                  avisos={textoExcluidosCandidatos(data?.excluidos, movimiento.monto, {
                    monedaCuenta,
                    dias,
                    montoBuscado: data?.excluidos_monto,
                    incluyeNoBancarios: incluirNoBancarios,
                    fechaCargo: movimiento.fecha,
                  })}
                  onVolverABuscar={() => setRecarga((n) => n + 1)}
                  onMostrarNoBancarios={mostrarNoBancarios}
                />
              ) : null}
            </div>
            {estado.tipo === "lista" && estado.texto && (
              <p className="text-[11px] text-muted-foreground">{estado.texto}</p>
            )}
            {estado.tipo === "lista" && filas.some(puedeCorregirFechaDeCandidato) && (
              <p className="text-[11px] text-muted-foreground">{AYUDA_CORREGIR_FECHA}</p>
            )}
            {suma && <p className={cn("text-xs font-medium", CLASE_TONO[suma.tono])}>{suma.texto}</p>}
            {avisoCruzado && (
              <div
                role="status"
                data-aviso-cruzado=""
                className="space-y-0.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300"
              >
                <p>{avisoCruzado.texto}</p>
                <p className="font-medium">{avisoCruzado.detalle}</p>
              </div>
            )}
            {hayNoBancarios && (
              <CampoJustificacion
                id={idJustificacion}
                etiqueta={etiquetaJustificacion(marcados)}
                valor={textoJustificacion}
                onCambiar={setTextoJustificacion}
                disabled={pending}
              />
            )}
          </div>
        )}

        {/* La IA PROPONE (★ dentro de la lista); vincular lo confirma una persona. */}
        <div className="flex flex-wrap items-center gap-2">
          {sug.tipo === "cargando" ? (
            <span className="text-xs text-muted-foreground">{BUSCANDO_SUGERENCIA_IA}</span>
          ) : (
            <button
              type="button"
              className="cursor-pointer text-xs text-brand-600 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              onClick={pedirIa}
              disabled={pending}
            >
              {BOTON_SUGERIR_IA}
            </button>
          )}
        </div>
        {sugerencia && sugerencia.gasto_id_sugerido && (
          <div className="space-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              >
                {ETIQUETA_SUGERENCIA_IA}
              </Badge>
              <span className="text-muted-foreground">{textoConfianza(sugerencia.confianza).texto}</span>
            </div>
            {sugerencia.razon && <p className="text-muted-foreground">{sugerencia.razon}</p>}
            {(sugerencia.evidencias?.length ?? 0) > 0 && (
              <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                {sugerencia.evidencias!.map((e) => (
                  <li key={e}>· {e}</li>
                ))}
              </ul>
            )}
            {notaSugerido && <p className="text-[11px] text-amber-700 dark:text-amber-300">{notaSugerido}</p>}
            <p className="text-[11px] text-muted-foreground">{NOTA_IA_PROPONE}</p>
          </div>
        )}
        {sugerencia && !sugerencia.disponible && (
          <p className="text-xs text-muted-foreground">{TEXTO_IA_NO_DISPONIBLE}</p>
        )}
        {sugerencia &&
          sugerencia.disponible &&
          !sugerencia.gasto_id_sugerido &&
          (sugerencia.motivo_sin_match ?? sugerencia.razon) && (
            <p className="text-xs text-muted-foreground">
              {textoIaSinPropuesta(sugerencia.motivo_sin_match ?? sugerencia.razon ?? "")}
            </p>
          )}

        {!modoRespaldo && (
          <p className="text-[11px] text-muted-foreground">
            {NOTA_VENTANA_CARGO(dias, incluirNoBancarios, cruzaUsd)}
          </p>
        )}
      </div>
      <DialogFooter className="sm:justify-between">
        {/* «¿No está el gasto? Créalo» (12-oct-2026): el alta prellenada con
            el cargo, tras revisar duplicados y lo que dice la IA. */}
        {catalogosGasto ? (
          <button
            type="button"
            className="cursor-pointer self-center text-xs text-brand-600 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            onClick={abrirCrear}
            disabled={pending}
            title={TITULO_ABRIR_CREAR}
          >
            {BOTON_ABRIR_CREAR}
          </button>
        ) : (
          <span />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onCerrar} disabled={pending}>
            {BOTON_CANCELAR}
          </Button>
          {modoRespaldo ? (
            <Button onClick={vincularUno} disabled={pending || !seleccionUnica}>
              {pending ? TEXTO_VINCULANDO : botonVincularGastos(seleccionUnica ? 1 : 0)}
            </Button>
          ) : (
            <Button
              className="cursor-pointer"
              onClick={vincular}
              disabled={pending || marcados.length === 0 || faltaJustificacion}
            >
              {pending ? TEXTO_VINCULANDO : avisoCruzado ? avisoCruzado.boton : botonVincularGastos(marcados.length)}
            </Button>
          )}
        </div>
      </DialogFooter>
      {/* «Corregir la fecha del gasto», ANIDADO dentro del árbol de este
          diálogo (el mismo lugar que el alta en el paso «crear»). */}
      {editandoFecha && (
        <CorregirFechaGastoDialog
          key={editandoFecha.id}
          candidato={editandoFecha}
          movimiento={movimiento}
          monedaCuenta={monedaCuenta}
          dias={dias}
          onCerrar={() => setEditandoFecha(null)}
          onCorregida={trasCorregirFecha}
          onFechaVigente={ponerFecha}
          onGastoNoExiste={gastoYaNoExiste}
          onResultadoIncierto={recargarTrasIncierto}
        />
      )}
    </>
  );
}

/**
 * Paso previo a crear el gasto desde el cargo (12-oct-2026): el resumen del
 * cargo, los POSIBLES DUPLICADOS (mismo monto, ±120 días, también en
 * efectivo; y por qué no salen los excluidos), el veredicto de la IA y la
 * casilla de confirmación explícita. Aquí no se crea ni se liga nada.
 */
function PasoCrearGasto({
  movimiento,
  monedaCuenta,
  cargando,
  error,
  duplicados,
  avisos,
  ia,
  confirmado,
  onConfirmado,
  disabled,
}: {
  movimiento: MovimientoBancario;
  monedaCuenta: string | null;
  cargando: boolean;
  error: string | null;
  duplicados: readonly GastoCandidato[];
  avisos: readonly AvisoExcluidos[];
  ia: VeredictoIa;
  confirmado: boolean;
  onConfirmado: (v: boolean) => void;
  disabled: boolean;
}) {
  const idCasilla = useId();
  const claseIa =
    ia.tipo === "sugiere" && ia.alta
      ? "border-red-500/40 bg-red-500/5 text-red-700 dark:text-red-300"
      : ia.tipo === "sugiere"
        ? "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-300"
        : "border-border bg-muted/30 text-muted-foreground";
  return (
    <div className="space-y-3" data-paso-crear-gasto>
      <p className="text-xs text-muted-foreground">{textoResumenCargo(movimiento, monedaCuenta)}</p>
      <div className="rounded-lg border border-border">
        <p className="border-b border-border px-3 py-2 text-xs font-medium">{ETIQUETA_DUPLICADOS}</p>
        {cargando ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">{TEXTO_BUSCANDO_DUPLICADOS}</p>
        ) : error ? (
          <p className="px-3 py-3 text-xs text-amber-700 dark:text-amber-300">
            {TEXTO_DUPLICADOS_NO_LEIDOS} {error}
          </p>
        ) : duplicados.length === 0 ? (
          <VacioCandidatos texto={TEXTO_SIN_DUPLICADOS} avisos={avisos} />
        ) : (
          <>
            <ul className="max-h-56 divide-y divide-border overflow-y-auto">
              {duplicados.map((c) => {
                const ficha = fichaCandidatoGasto(c);
                const desc = descripcionCandidatoGasto(ficha);
                const sugerido = ia.tipo === "sugiere" && ia.gastoId === c.id;
                return (
                  <li key={c.id} className="px-3 py-2 text-xs">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{etiquetaCandidatoGasto(ficha)}</span>
                      <BadgeMedioCandidato candidato={c} />
                      {c.conciliado && (
                        <Badge variant="outline" className="text-[10px]">
                          Ya conciliado
                        </Badge>
                      )}
                      {sugerido && (
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          {ETIQUETA_SUGERIDO}
                        </span>
                      )}
                    </span>
                    {desc && (
                      // El tooltip lleva el número de factura ENTERO (la línea lo acorta).
                      <span
                        className="block truncate text-muted-foreground"
                        title={tituloDescripcionCandidatoGasto(ficha) ?? undefined}
                      >
                        {desc}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <VacioCandidatos texto={null} avisos={avisos} />
          </>
        )}
      </div>
      <p className={cn("rounded-lg border px-3 py-2 text-xs", claseIa)} data-veredicto-ia={ia.tipo}>
        ✨ {ia.texto}
        {ia.tipo === "sugiere" && ia.razon ? ` ${ia.razon}` : ""}
      </p>
      <label htmlFor={idCasilla} className="flex cursor-pointer items-start gap-2 text-xs">
        <input
          id={idCasilla}
          type="checkbox"
          checked={confirmado}
          onChange={(e) => onConfirmado(e.target.checked)}
          disabled={disabled}
          className="mt-0.5 h-4 w-4 cursor-pointer accent-brand-600"
        />
        <span className="font-medium">{casillaConfirmacion(ia)}</span>
      </label>
      <p className="text-[11px] text-muted-foreground">{NOTA_PRELLENADO}</p>
    </div>
  );
}
