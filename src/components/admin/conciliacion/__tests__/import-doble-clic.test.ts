/**
 * IMPORTAR EL ESTADO DE CUENTA: UN CLIC = UNA IMPORTACIÓN (3-dic-2026).
 *
 * Reporte de la oficina: «los movimientos en el estado de cuenta se están
 * repitiendo… casi nos da un infarto con 31K que estaban perdidos». El
 * 25-nov-2026 el mismo archivo de GASTOS GNRAL entró dos veces con 1.4 s de
 * diferencia (y el 1-dic otro con 1.9 s): el botón «Importar» solo se
 * bloqueaba cuando el servidor contestaba con el job, y mientras el archivo
 * subía un segundo clic mandaba OTRA importación.
 *
 * El candado de fondo vive en el API (una importación a la vez por cuenta,
 * invariante 152); aquí se vigila que el diálogo no vuelva a mandar dos.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(resolve(__dirname, "../import-dialog.tsx"), "utf8");
const cuerpoOnImport = src.slice(src.indexOf("const onImport = ("), src.indexOf("// Polling del avance"));

describe("diálogo de importación: el doble clic no manda dos importaciones", () => {
  it("«importing» es verdadero desde el primer clic (enviando) y mientras el job corre", () => {
    expect(src).toContain('const importing = enviando || (job != null && job.estado === "PROCESANDO");');
    expect(src).toContain("const enviandoRef = useRef(false);");
  });

  it("onImport sale si ya hay un envío en curso, y marca el envío ANTES de llamar al servidor", () => {
    const guarda = cuerpoOnImport.indexOf("if (enviandoRef.current || importing) return;");
    const marca = cuerpoOnImport.indexOf("enviandoRef.current = true;");
    const llamada = cuerpoOnImport.indexOf("importarMovimientosAsyncAction(");
    expect(guarda).toBeGreaterThan(-1);
    expect(marca).toBeGreaterThan(guarda);
    expect(llamada).toBeGreaterThan(marca);
    // Una sola llamada a la action en todo el manejador.
    expect(cuerpoOnImport.match(/importarMovimientosAsyncAction\(/g)).toHaveLength(1);
  });

  it("al contestar el servidor (con job o con error) el envío se suelta: se puede reintentar tras un fallo", () => {
    const llamada = cuerpoOnImport.indexOf("importarMovimientosAsyncAction(");
    const suelta = cuerpoOnImport.indexOf("enviandoRef.current = false;");
    const error = cuerpoOnImport.indexOf('toast.error(res.error ?? "Error al importar")');
    expect(suelta).toBeGreaterThan(llamada);
    expect(error).toBeGreaterThan(suelta);
    expect(cuerpoOnImport).toContain("setEnviando(false);");
  });

  it("los botones de importar y «Cancelar» se bloquean con «importing»", () => {
    expect(src).toContain("disabled={importing || revisandoVista || !parsed || parsed.total === 0}");
    expect(src).toMatch(/disabled=\{importing\}\s*>\s*Cancelar/);
  });
});
