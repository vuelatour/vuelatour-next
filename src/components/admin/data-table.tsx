"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpDownIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { coincideBusqueda } from "@/lib/admin/busqueda";
import { useFilasActivas } from "@/hooks/use-filas-activas";
import { FilaNavegable } from "@/components/admin/fila-navegable";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * Tabla de LISTA unificada del panel (fuente única): paginado con selector
 * de filas por página (10/20/50/100), búsqueda rápida instantánea opcional,
 * encabezados fijos al hacer scroll (vienen del <Table> base) y, desde el
 * 13-oct-2026, fila ACTIVA + teclado ↑/↓/Home/End/Enter/Esc en TODAS las
 * tablas (`hooks/use-filas-activas`; reglas puras y decisión ARIA en
 * `lib/admin/filas-activas`).
 *
 * Uso: las páginas (server) arman filas serializables y las pasan a un
 * componente cliente delgado que define las columnas. Las tablas de RESUMEN
 * (matrices con totales, reportes) no son listas: esas siguen usando los
 * primitivos de ui/table.
 */
export interface DataTableColumn<T> {
  /** Identificador estable de la columna. */
  key: string;
  header: React.ReactNode;
  headClassName?: string;
  cellClassName?: string;
  cell: (row: T) => React.ReactNode;
  /** true = esta celda NO se envuelve en el link de fila (acciones/botones). */
  noLink?: boolean;
  /**
   * true = encabezado ORDENABLE (requiere la prop `orden` de la tabla): se
   * pinta como botón con flecha ↑/↓ y el clic avisa a `orden.alPulsarColumna`.
   */
  ordenable?: boolean;
}

/**
 * Orden de una lista (opcional, 24-sep-2026). La tabla NO ordena: el padre le
 * pasa `rows` YA ordenadas con su lógica pura (testeable) y aquí solo se
 * pintan los encabezados clicables y los atajos. Al cambiar el orden la tabla
 * vuelve a la página 1: lo que el operador pidió ver primero queda arriba.
 */
export interface DataTableOrden {
  /** Dirección vigente de una columna ordenable (null = no ordena por ella). */
  direccion: (columnaKey: string) => "asc" | "desc" | null;
  alPulsarColumna: (columnaKey: string) => void;
  /** Atajos visibles junto al buscador («A–Z», «Se están acabando primero»…). */
  atajos?: ReadonlyArray<{ valor: string; etiqueta: string; titulo?: string }>;
  /** Atajo resaltado; null = ninguno (se ordena por una columna). */
  atajoActivo?: string | null;
  alElegirAtajo?: (valor: string) => void;
}

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

interface DataTableProps<T> {
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  /** Texto por fila para la búsqueda rápida; si se da, aparece el buscador. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Link de fila: envuelve el contenido de cada celda (salvo noLink). */
  rowHref?: (row: T) => string;
  rowClassName?: (row: T) => string | undefined;
  defaultPageSize?: PageSize;
  /**
   * Prefijo de los query params que persisten búsqueda (`${syncId}q`) y
   * página (`${syncId}p`) en la URL, para que al volver de un detalle la
   * tabla quede como estaba. Si una página tiene DOS tablas, cada una debe
   * pasar un syncId distinto.
   */
  syncId?: string;
  /**
   * Sub-filas PEGADAS a su fila padre (p. ej. los pagos de una compra
   * expandida): se pintan justo debajo con las mismas columnas, pero NO
   * cuentan para paginar ni las toca la búsqueda — el padre decide si las
   * devuelve (y su `searchText` debe incluir el texto de ellas si quiere que
   * la búsqueda las alcance). Así un grupo nunca queda partido entre dos
   * páginas ni con hijos huérfanos al filtrar.
   */
  subRows?: (row: T) => T[] | undefined;
  /**
   * true = el server NO alcanzó a cargar todas las filas (corte defensivo
   * del patrón anti-cap): la búsqueda rápida sin resultados avisa que el
   * registro puede estar fuera de lo cargado, en vez de afirmar que no
   * existe (auditoría 29-ago: 'ya lo había guardado y no está').
   */
  huboCorte?: boolean;
  /** Orden por columnas y atajos (ver `DataTableOrden`). */
  orden?: DataTableOrden;
  /**
   * Aviso al padre con las filas que QUEDAN tras la búsqueda rápida (todas
   * las páginas, no solo la visible). ADITIVO (25-sep-2026): lo usa «Mover
   * a…» del inventario para actuar sobre lo que el operador está viendo. Se
   * llama en un efecto cuando cambia el CONJUNTO (clave estable = ids unidos),
   * nunca en render.
   */
  alCambiarFiltradas?: (filas: T[]) => void;
  /**
   * Controles propios de la pantalla en la MISMA barra del buscador (ADITIVO,
   * 10-dic-2026): filtros y acciones que antes ocupaban un renglón aparte
   * arriba de la tabla. Van entre el buscador y los atajos de orden.
   */
  barraExtra?: React.ReactNode;
}

/**
 * Preferencia global del panel (localStorage): cuántas filas por página
 * quiere ver el user. Como store externo para hidratar sin mismatch (el
 * server siempre pinta el default) y sincronizar todas las tablas abiertas.
 */
const PAGE_SIZE_STORAGE_KEY = "vt-tabla-filas-por-pagina";
const PAGE_SIZE_EVENT = "vt-tabla-filas-por-pagina-cambio";

const pageSizeStore = {
  subscribe(cb: () => void) {
    window.addEventListener("storage", cb);
    window.addEventListener(PAGE_SIZE_EVENT, cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener(PAGE_SIZE_EVENT, cb);
    };
  },
  get(): PageSize | null {
    const v = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    return (PAGE_SIZES as readonly number[]).includes(v) ? (v as PageSize) : null;
  },
  set(n: PageSize) {
    localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(n));
    window.dispatchEvent(new Event(PAGE_SIZE_EVENT));
  },
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  searchText,
  searchPlaceholder = "Buscar en la tabla…",
  rowHref,
  rowClassName,
  defaultPageSize = 20,
  syncId = "t",
  subRows,
  huboCorte = false,
  orden,
  barraExtra,
  alCambiarFiltradas,
}: DataTableProps<T>) {
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);

  // ── Persistencia en la URL (query params ${syncId}q / ${syncId}p) ──
  // El server no conoce la URL, así que el estado arranca vacío y un efecto
  // post-mount aplica los params UNA vez: así la hidratación no truena
  // (server y cliente pintan lo mismo) y al volver de un detalle con
  // router.back() la tabla restaura búsqueda y página.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get(`${syncId}q`);
    const p = Number(params.get(`${syncId}p`));
    // Restaurar DESDE la URL (sistema externo) una sola vez al montar es el
    // caso legítimo que el linter no distingue de un efecto en cascada.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setBusqueda(q);
    if (Number.isInteger(p) && p > 1) setPagina(p);
  }, [syncId]);

  // Escribe el estado a la URL SIN recargar ni ensuciar el historial
  // (replaceState, integrado con el router de Next). Conserva el resto de
  // params (filtros del server como aeronave_id no se tocan).
  const escribirUrl = useCallback(
    (q: string, p: number) => {
      const url = new URL(window.location.href);
      if (q.trim()) url.searchParams.set(`${syncId}q`, q);
      else url.searchParams.delete(`${syncId}q`);
      if (p > 1) url.searchParams.set(`${syncId}p`, String(p));
      else url.searchParams.delete(`${syncId}p`);
      window.history.replaceState(null, "", url.toString());
    },
    [syncId],
  );

  // Debounce de la búsqueda (~300ms) para no reescribir la URL por tecla.
  const debounceRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      // Al desmontar (p. ej. navegar al detalle) se cancela cualquier
      // escritura pendiente para no pisar la URL de la página nueva.
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const cambiarBusqueda = (q: string) => {
    setBusqueda(q);
    setPagina(1); // nueva búsqueda = de vuelta a la página 1
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      escribirUrl(q, 1);
    }, 300);
  };

  const cambiarPagina = (p: number) => {
    setPagina(p);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    escribirUrl(busqueda, p);
  };

  const guardado = useSyncExternalStore(
    pageSizeStore.subscribe,
    pageSizeStore.get,
    () => null,
  );
  const pageSize = guardado ?? defaultPageSize;

  const cambiarPageSize = (n: PageSize) => {
    cambiarPagina(1);
    pageSizeStore.set(n);
  };

  // Nuevo orden = de vuelta a la página 1 (y a la URL) ANTES de avisar al
  // padre: quedarse en la página 3 escondería justo lo que se pidió ver arriba.
  const pulsarColumna = (key: string) => {
    if (!orden) return;
    cambiarPagina(1);
    orden.alPulsarColumna(key);
  };
  const elegirAtajo = (valor: string) => {
    if (!orden?.alElegirAtajo) return;
    cambiarPagina(1);
    orden.alElegirAtajo(valor);
  };
  const atajos = orden?.alElegirAtajo ? (orden.atajos ?? []) : [];

  // Búsqueda «tipo Algolia» (12-oct-2026, FUENTE ÚNICA lib/admin/busqueda):
  // sin acentos ni mayúsculas, por PALABRAS en cualquier orden, con un error
  // de dedo en palabras de 5+ letras y montos con miles («$2,801.40»). El
  // ORDEN de las filas no cambia: lo decide el padre (columnas ordenables).
  const filtradas = useMemo(() => {
    if (!searchText || !busqueda.trim()) return rows;
    return rows.filter((r) => coincideBusqueda(searchText(r), busqueda));
  }, [rows, busqueda, searchText]);

  // Aviso al padre (opcional) SOLO cuando cambia el conjunto: la clave son los
  // ids unidos, así un re-render con las mismas filas no dispara nada. El
  // callback se lee de una ref para no depender de su identidad.
  const clavesFiltradas = alCambiarFiltradas ? filtradas.map(rowKey).join("|") : "";
  const avisarRef = useRef(alCambiarFiltradas);
  const filtradasRef = useRef(filtradas);
  useEffect(() => {
    avisarRef.current = alCambiarFiltradas;
    filtradasRef.current = filtradas;
  });
  useEffect(() => {
    avisarRef.current?.(filtradasRef.current);
  }, [clavesFiltradas]);

  // Página segura DERIVADA: si el filtro o un refetch encogen la lista, no
  // se queda apuntando a una página que ya no existe.
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / pageSize));
  const paginaActual = Math.min(pagina, totalPaginas);
  const desde = (paginaActual - 1) * pageSize;
  const visibles = filtradas.slice(desde, desde + pageSize);

  // Fila ACTIVA + teclado ↑/↓/Home/End/Enter/Esc (13-oct-2026): un clic o el
  // foco dejan una fila resaltada y las flechas la mueven entre las filas
  // PINTADAS (página actual, sub-filas incluidas, orden DOM). Qué NO hace: no
  // persiste (ni URL ni localStorage), en el borde NO cambia de página (la
  // paginación escribe la URL y haría desaparecer la fila bajo el dedo) y
  // Enter abre SOLO `rowHref` (el mismo clic del <Link> de la primera celda).
  // La activa NO es estado de esta tabla: vive en el hook (un ref) y cada
  // `FilaNavegable` se suscribe por fila, así un ↓ no repinta las 100 filas.
  // Reglas puras y decisión ARIA en lib/admin/filas-activas.ts; sin props
  // nuevas: aplica a TODAS las tablas.
  const clavesRender = subRows
    ? visibles.flatMap((r) => [rowKey(r), ...(subRows(r) ?? []).map(rowKey)])
    : visibles.map(rowKey);
  const filasActivas = useFilasActivas(clavesRender);

  const conBuscador = !!searchText && rows.length > 0;
  const conAtajos = atajos.length > 0 && rows.length > 0;
  // Sin suficientes filas no hay nada que paginar: la barra solo estorba.
  const conBarra = filtradas.length > PAGE_SIZES[0] || rows.length > pageSize;

  const pintarFila = (row: T) => {
    const href = rowHref?.(row);
    return (
      <FilaNavegable
        key={rowKey(row)}
        filas={filasActivas}
        clave={rowKey(row)}
        href={href}
        className={
          (href ? "cursor-pointer hover:bg-muted/40 " : "") +
          (rowClassName?.(row) ?? "")
        }
      >
        {columns.map((c) => (
          <TableCell key={c.key} className={c.cellClassName}>
            {href && !c.noLink ? (
              <Link href={href} className="block">
                {c.cell(row)}
              </Link>
            ) : (
              c.cell(row)
            )}
          </TableCell>
        ))}
      </FilaNavegable>
    );
  };

  return (
    <div>
      {(conBuscador || conAtajos || barraExtra) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
          {conBuscador && (
            <div className="relative w-full max-w-xs">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => cambiarBusqueda(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 pl-8 text-sm"
                aria-label="Buscar en la tabla"
              />
            </div>
          )}
          {barraExtra}
          {conAtajos && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Ordenar:</span>
              <div role="group" aria-label="Ordenar" className="flex flex-wrap gap-1.5">
                {atajos.map((a) => {
                  const activo = orden?.atajoActivo === a.valor;
                  return (
                    <button
                      key={a.valor}
                      type="button"
                      aria-pressed={activo}
                      title={a.titulo}
                      onClick={() => elegirAtajo(a.valor)}
                      className={cn(
                        "inline-flex h-8 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        activo
                          ? "bg-brand-600 text-white"
                          : "bg-muted text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {a.etiqueta}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => {
              if (!c.ordenable || !orden) {
                return (
                  <TableHead key={c.key} className={c.headClassName}>
                    {c.header}
                  </TableHead>
                );
              }
              const dir = orden.direccion(c.key);
              const Flecha =
                dir === "asc" ? ArrowUpIcon : dir === "desc" ? ArrowDownIcon : ChevronUpDownIcon;
              return (
                <TableHead
                  key={c.key}
                  className={c.headClassName}
                  aria-sort={
                    dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"
                  }
                >
                  <button
                    type="button"
                    onClick={() => pulsarColumna(c.key)}
                    title={dir ? "Clic para invertir el orden" : "Clic para ordenar por esta columna"}
                    className={cn(
                      "-mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                      dir ? "text-foreground" : "text-foreground/80 hover:text-foreground",
                    )}
                  >
                    {c.header}
                    <Flecha
                      aria-hidden="true"
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        dir ? "text-brand-600" : "text-muted-foreground/60",
                      )}
                    />
                  </button>
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody {...filasActivas.propsCuerpo}>
          {visibles.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="py-8 text-center text-sm text-muted-foreground whitespace-normal"
              >
                Sin resultados para &ldquo;{busqueda.trim()}&rdquo;.{" "}
                {huboCorte && (
                  <span className="text-amber-600 dark:text-amber-400">
                    Ojo: no todas las filas están cargadas — el registro puede
                    estar fuera de lo mostrado; acótalo con los filtros de
                    arriba.{" "}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => cambiarBusqueda("")}
                  className="cursor-pointer underline underline-offset-2 hover:text-foreground"
                >
                  Limpiar búsqueda
                </button>
              </TableCell>
            </TableRow>
          ) : (
            visibles.map((row) => {
              // Sin subRows la fila se pinta igual que siempre (los demás
              // consumidores no cambian). Con hijas: un Fragment por fila
              // padre, hijas pegadas debajo, fuera del conteo de paginado.
              if (!subRows) return pintarFila(row);
              const hijas = subRows(row) ?? [];
              return (
                <Fragment key={rowKey(row)}>
                  {pintarFila(row)}
                  {hijas.map(pintarFila)}
                </Fragment>
              );
            })
          )}
        </TableBody>
      </Table>

      {conBarra && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3">
          <p className="text-xs text-muted-foreground">
            {filtradas.length === 0
              ? "0 resultados"
              : `${desde + 1}–${Math.min(desde + pageSize, filtradas.length)} de ${filtradas.length}`}
            {filtradas.length !== rows.length && (
              <span> (filtrados de {rows.length})</span>
            )}
          </p>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Filas por página
              <select
                value={pageSize}
                onChange={(e) => cambiarPageSize(Number(e.target.value) as PageSize)}
                className="h-8 cursor-pointer rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => cambiarPagina(paginaActual - 1)}
                disabled={paginaActual <= 1}
                aria-label="Página anterior"
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                Página {paginaActual} de {totalPaginas}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => cambiarPagina(paginaActual + 1)}
                disabled={paginaActual >= totalPaginas}
                aria-label="Página siguiente"
              >
                <ChevronRightIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
