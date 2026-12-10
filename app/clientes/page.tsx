import Link from "next/link";
import { ChartNoAxesColumnIncreasing, ContactRound, FileText, Home, Pencil, Phone, Save, Search, Sparkles, User, Users } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { crearCliente } from "./actions";
import { EliminarClienteButton } from "@/components/EliminarClienteButton";
import { Pagination } from "@/components/Pagination";
import { listarClientesConEstado } from "@/lib/clientes";

export const dynamic = "force-dynamic";
const pageSize = 6;

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ guardado?: string; page?: string; q?: string }> }) {
  const params = await searchParams;
  const q = (params.q || "").trim();
  const page = Math.max(1, Number(params.page) || 1);
  const clientesOrdenados = await listarClientesConEstado(q);
  const totalPages = Math.max(1, Math.ceil(clientesOrdenados.length / pageSize));
  const clientes = clientesOrdenados.slice((Math.min(page, totalPages) - 1) * pageSize, Math.min(page, totalPages) * pageSize);

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={ContactRound} accent={Sparkles} tone="blue" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Personas</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Clientes</h1>
        </div>
        <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
          <Home aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <form action={crearCliente} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <div>
          <p className="ui-label">Nuevo cliente</p>
          <h2 className="text-xl font-bold text-[var(--brand)]">Datos de contacto</h2>
        </div>
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="nombre">
            Nombre <User aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" id="nombre" name="nombre" placeholder="Ej. María López" required minLength={2} />
        </div>

        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="telefono">
            Teléfono <Phone aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" id="telefono" name="telefono" placeholder="55 1234 5678" inputMode="tel" />
        </div>

        <div>
          <label className="ui-label" htmlFor="notas">
            Notas
          </label>
          <textarea className="ui-input mt-2 min-h-24 py-4" id="notas" name="notas" placeholder="Notas adicionales" />
        </div>

        <button className="ui-button-primary gap-2" type="submit">
          <Save aria-hidden="true" className="size-5" />
          Guardar
        </button>
      </form>

      <section className="grid gap-3" aria-label="Lista de clientes">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--brand)]">Clientes activos</h2>
          <Users className="size-6 text-[var(--primary)]" aria-hidden="true" />
        </div>
        <form className="flex gap-3 rounded-[1.75rem] bg-white p-3 shadow-sm" action="/clientes">
          <input className="ui-input" defaultValue={q} name="q" placeholder="Buscar cliente" />
          <button className="ui-button-secondary min-h-14 px-4" type="submit" aria-label="Filtrar" title="Filtrar">
            <Search aria-hidden="true" className="size-5" />
          </button>
        </form>
        {clientes.length === 0 ? (
          <p className="rounded-[1.75rem] bg-white p-4 text-[var(--text-muted)] shadow-sm">Todavía no hay clientes registrados.</p>
        ) : (
          clientes.map((cliente) => {
            return (
              <article className="rounded-[1.75rem] bg-white p-4 shadow-sm" key={cliente.id}>
                <div className="flex min-w-0 gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                    <User className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold text-[var(--text-main)]">{cliente.nombre}</h3>
                    <p className="ui-label">{cliente.telefono || "Sin telefono"}</p>
                  </div>
                </div>
                {cliente.notas ? <p className="mt-3 text-sm text-[var(--text-muted)]">{cliente.notas}</p> : null}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-[1.5rem] bg-[var(--app-bg)] p-3">
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">Compras</p>
                    <p className="font-bold text-[var(--brand)]">{cliente._count.ventas}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">Crédito</p>
                    <p className={`font-bold ${cliente.saldo > 0 ? "text-red-700" : "text-green-700"}`}>{cliente.saldo > 0 ? "Debe" : "No debe"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">Cambio</p>
                    <p className={`font-bold ${cliente.cambioPendiente > 0 ? "text-amber-700" : "text-[var(--text-muted)]"}`}>{cliente.cambioPendiente > 0 ? "Pendiente" : "Sin cambio"}</p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2 border-t border-[var(--border-soft)] pt-3">
                  <Link
                    aria-label={`Historial de ${cliente.nombre}`}
                    className="ui-icon-button size-10 rounded-full"
                    href={`/clientes/${cliente.id}/historial`}
                    title="Historial"
                  >
                    <ChartNoAxesColumnIncreasing aria-hidden="true" className="size-5" />
                  </Link>
                  <Link
                    aria-label={`Estado de cuenta de ${cliente.nombre}`}
                    className="ui-icon-button size-10 rounded-full"
                    href={cliente.estadoToken ? `/estado/${cliente.estadoToken}` : `/clientes/${cliente.id}/estado`}
                    title="Estado de cuenta"
                  >
                    <FileText aria-hidden="true" className="size-5" />
                  </Link>
                  <Link
                    aria-label={`Editar ${cliente.nombre}`}
                    className="ui-icon-button size-10 rounded-full"
                    href={`/clientes/${cliente.id}/editar`}
                    title="Editar"
                  >
                    <Pencil aria-hidden="true" className="size-5" />
                  </Link>
                  <EliminarClienteButton clienteId={cliente.id} nombre={cliente.nombre} />
                </div>
              </article>
            );
          })
        )}
        <Pagination basePath="/clientes" page={page} q={q} totalPages={totalPages} />
      </section>
    </main>
  );
}
