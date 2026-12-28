import type { Metadata } from "next";
import Link from "next/link";
import { TITULOS_SECCION } from "@/lib/admin/titulos-pestana";
import { WalletIcon } from "@heroicons/react/24/outline";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FondosTable } from "@/components/admin/caja-chica/fondos-table";
import { CajasCerradasTable } from "@/components/admin/caja-chica/cajas-cerradas-table";
import { FondoCreateButton } from "@/components/admin/caja-chica/fondo-create-button";
import { listElegiblesFondo, listFondos } from "@/lib/api/caja-chica-server";
import { listUsers } from "@/lib/api/users-server";
import { getMe } from "@/lib/api/me";
import { Degradaciones } from "@/lib/api/degradar";
import { AvisoDegradado } from "@/components/admin/aviso-degradado";
import {
  HREF_CAJAS_ABIERTAS,
  HREF_CAJAS_CERRADAS,
  PARAM_CERRADAS,
  TEXTO_VER_ABIERTAS,
  mostrarVerCerradas,
  puedeGestionarCaja,
  textoConteoCerradas,
  textoVerCerradas,
  verCerradasDeUrl,
} from "@/lib/admin/caja-chica-fondo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: TITULOS_SECCION.cajaChica };

const CLASE_LIGA =
  "inline-flex cursor-pointer items-center rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground";

export default async function CajaChicaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  // `?cerradas=1` (23-dic-2026): la lista de cajas CERRADAS, con «Reabrir».
  // Cualquier otro valor se ignora (lista normal).
  const verCerradas = verCerradasDeUrl(sp[PARAM_CERRADAS]);
  // Cerrar / reabrir: Dirección, Administración y Facturación (GESTION del
  // API). `getMe` está cacheado por petición: el layout ya lo pidió.
  const me = await getMe().catch(() => null);
  const puedeGestionar = puedeGestionarCaja(me?.rol);

  if (verCerradas) {
    const { data: cerradas } = await listFondos({ activo: false, limit: 200 });
    return (
      <div className="space-y-6">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-sm text-muted-foreground">Tesorería · Caja chica</p>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Cajas cerradas</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {textoConteoCerradas(cerradas.length)}. Su historial y su Excel «Por reponer» se
              conservan: abre la caja para verlos.
            </p>
          </div>
          <Link href={HREF_CAJAS_ABIERTAS} className={CLASE_LIGA}>
            {TEXTO_VER_ABIERTAS}
          </Link>
        </div>
        <Card>
          <CardContent className="p-0">
            <CajasCerradasTable fondos={cerradas} puedeGestionar={puedeGestionar} />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Los FONDOS son el dato principal; los catálogos de "Abrir fondo" y
  // "Autorizado por" degradan con aviso.
  const degradado = new Degradaciones();
  const [{ data: fondos, count, cerradas }, usersRes, elegiblesRes] = await Promise.all([
    listFondos({ limit: 200 }),
    degradado.opcional("los usuarios", listUsers({ limit: 200 }), {
      data: [] as Awaited<ReturnType<typeof listUsers>>["data"],
    }),
    degradado.opcional("quién puede recibir fondo", listElegiblesFondo(), {
      data: [] as Awaited<ReturnType<typeof listElegiblesFondo>>["data"],
    }),
  ]);

  // Quién puede recibir fondo lo decide el API contra la tabla de fondos: el
  // flag `tiene_fondo_caja` del usuario se marcaba a mano y escondía personas
  // que nunca tuvieron fondo (jul 2026: Luis Cáceres, Abraham Zamora).
  const sinFondo = elegiblesRes.data.map((u) => ({
    id: u.id,
    nombre: u.nombre,
    rol: u.rol,
  }));

  // Para el selector "Autorizado por" al registrar movimientos.
  const usuarios = usersRes.data.map((u) => ({ id: u.id, nombre: u.nombre }));

  // «Ver cajas cerradas (N)»: con el conteo del API solo si hay alguna; sin
  // el conteo (lectura caída) se ofrece igual, sin número.
  const ligaCerradas = mostrarVerCerradas(cerradas) ? (
    <Link href={HREF_CAJAS_CERRADAS} className={CLASE_LIGA}>
      {textoVerCerradas(cerradas)}
    </Link>
  ) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">Tesorería</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Caja chica</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {count} {count === 1 ? "fondo activo" : "fondos activos"}. El saldo descuenta los gastos
            en efectivo de cada persona automáticamente.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ligaCerradas}
          <FondoCreateButton usuarios={sinFondo} />
        </div>
      </div>

      <AvisoDegradado faltantes={degradado.faltantes} />

      {fondos.length === 0 ? (
        <Card>
          <CardHeader className="text-center py-12">
            <div className="flex justify-center mb-4">
              <WalletIcon className="h-12 w-12 text-muted-foreground" />
            </div>
            <CardTitle>Sin fondos abiertos</CardTitle>
            <CardDescription>
              Abre un fondo para que pilotos y operativos comprueben sus gastos en efectivo.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <FondosTable
              fondos={fondos}
              usuarios={usuarios}
              puedeGestionar={puedeGestionar}
              meId={me?.id ?? null}
              rol={me?.rol ?? null}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
