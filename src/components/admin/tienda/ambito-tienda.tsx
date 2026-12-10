"use client";

import { useEffect } from "react";
import { ATRIBUTO_MODULO, VALOR_MODULO_TIENDA } from "@/lib/admin/tienda";

/**
 * Marca `<html data-modulo="tienda">` mientras se está DENTRO de Air Shop
 * (10-dic-2026). Los diálogos, menús y listas del panel se montan en portales
 * que cuelgan de `<body>`, fuera del marco del módulo: sin esta marca saldrían
 * en el rojo de VuelaTour. La regla que los pinta en violeta vive en
 * `app/globals.css` (`html[data-modulo="tienda"] [data-base-ui-portal]`).
 *
 * Mismo patrón que `ForceDarkMode`: un efecto que pone la marca al entrar y
 * la quita al salir del módulo (el marco se desmonta). No pinta nada.
 */
export function AmbitoTienda() {
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute(ATRIBUTO_MODULO, VALOR_MODULO_TIENDA);
    return () => {
      if (html.getAttribute(ATRIBUTO_MODULO) === VALOR_MODULO_TIENDA) html.removeAttribute(ATRIBUTO_MODULO);
    };
  }, []);
  return null;
}
