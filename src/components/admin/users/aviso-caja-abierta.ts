import { toast } from "sonner";
import { avisoCajaAbiertaAlDarDeBaja, cajaAbiertaDe } from "@/lib/admin/caja-chica-fondo";

/**
 * Tras dar de baja a un usuario (23-dic-2026, API 0.0.162): si el API dice
 * que tiene su caja chica ABIERTA (`caja_abierta` en la respuesta), se avisa
 * con un toast que no se va solo y que lleva a su caja para cerrarla. La baja
 * NO cierra la caja: cerrarla pide decidir qué pasó con el efectivo.
 *
 * Devuelve true si avisó. Sin la llave (API previo, usuario sin caja o caja
 * ya cerrada) no hace nada.
 */
export function avisarCajaAbiertaSiAplica(
  nombre: string | null | undefined,
  respuesta: unknown,
): boolean {
  const caja = cajaAbiertaDe(respuesta);
  if (!caja) return false;
  const aviso = avisoCajaAbiertaAlDarDeBaja(nombre, caja.fondo_id);
  toast.warning(aviso.titulo, {
    description: aviso.descripcion,
    duration: Infinity,
    closeButton: true,
    action: {
      label: aviso.accion,
      onClick: () => window.location.assign(aviso.href),
    },
  });
  return true;
}
