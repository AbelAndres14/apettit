import Link from "next/link";
import { cancelarPedido, crearPedido } from "./actions";
import { CalendarDays, ClipboardList, Home, Package, Save, Search, X } from "@/components/AppIcon";
import { CalendarClock, Plus } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { ClienteSearchField } from "@/components/ClienteSearchField";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { Pagination } from "@/components/Pagination";
import { listarClientesActivos } from "@/lib/clientes";
import { dayMonthYearFormatter, formatCantidadVenta } from "@/lib/formatters";
import { PedidoProductosFields } from "@/components/PedidoProductosFields";
import { EntregarPedidoForm } from "@/components/EntregarPedidoForm";
import { obtenerPedidosPage } from "@/lib/pedidos";
import { listarProductosActivos } from "@/lib/productos";
import { dateInputValue } from "@/lib/timezone";

export const dynamic = "force-dynamic";
const pageSize = 6;

const date = dayMonthYearFormatter;

export default async function PedidosPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const q = (params.q || "").trim();
  const page = Math.max(1, Number(params.page) || 1);
  const [clientes, productos, [pedidos, total]] = await Promise.all([listarClientesActivos(), listarProductosActivos(), obtenerPedidosPage(q, page, pageSize)]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={CalendarClock} accent={Plus} tone="teal" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Agenda de ventas</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Agendar venta</h1>
        </div>
        <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
          <Home aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <form action={crearPedido} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <div>
          <p className="ui-label">Venta programada</p>
          <h2 className="text-xl font-bold text-[var(--brand)]">¿Qué venta quieres agendar?</h2>
        </div>

        <ClienteSearchField clientes={clientes} />

        <PedidoProductosFields productos={productos.map((producto) => ({ id: producto.id, nombre: producto.nombre, precioVenta: Number(producto.precioVenta) }))} />
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="fechaEntrega">
            Fecha de entrega <CalendarDays aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" defaultValue={dateInputValue()} id="fechaEntrega" name="fechaEntrega" required type="date" />
        </div>

        <div>
          <label className="ui-label" htmlFor="notas">
            Notas
          </label>
          <textarea className="ui-input mt-2 min-h-24 py-4" id="notas" name="notas" placeholder="Detalles del pedido" />
        </div>

        <button className="ui-button-primary gap-2" type="submit">
          <Save aria-hidden="true" className="size-5" />
          Agendar venta
        </button>
      </form>

      <section className="grid gap-4" aria-label="Ventas pendientes de entrega">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--brand)]">Pendientes de entrega</h2>
          <div className="flex items-center gap-2">
            <Link className="ui-button-compact" href="/pedidos/entregados">Ventas entregadas</Link>
            <ClipboardList aria-hidden="true" className="size-6 text-[var(--primary)]" />
          </div>
        </div>
        <form className="flex gap-3 rounded-[1.75rem] bg-white p-3 shadow-sm" action="/pedidos">
          <input className="ui-input" defaultValue={q} name="q" placeholder="Buscar venta agendada" />
          <button className="ui-button-secondary min-h-14 px-4" type="submit" aria-label="Filtrar" title="Filtrar">
            <Search aria-hidden="true" className="size-5" />
          </button>
        </form>
        {pedidos.length === 0 ? (
          <p className="rounded-[1.75rem] bg-white p-4 text-[var(--text-muted)] shadow-sm">No hay ventas agendadas pendientes de entrega.</p>
        ) : (
          pedidos.map((pedido) => (
            <article className="rounded-[1.75rem] bg-white p-5 shadow-sm" key={pedido.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                    <Package className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-[var(--text-main)]">{pedido.cliente.nombre}</h3>
                    <div className="grid gap-1">
                      {pedido.productos.map((producto) => (
                        <p className="ui-label" key={producto.id}>
                          {producto.nombre} · {formatCantidadVenta(producto.piezas, producto.piezasPorUnidad)}
                        </p>
                      ))}
                    </div>
                    {pedido.notas ? <p className="mt-2 text-sm text-[var(--text-muted)]">{pedido.notas}</p> : null}
                  </div>
                </div>
                <p className="shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-sm font-bold text-[var(--primary)]">
                  {date.format(pedido.fechaEntrega)}
                </p>
              </div>
              <div className="mt-5 grid gap-2 rounded-[1.5rem] bg-[var(--app-bg)] p-3 sm:grid-cols-2">
                <p className="ui-label sm:col-span-2">Al entregarla, se registrará un solo ticket con todos estos productos.</p>
                <EntregarPedidoForm pedidoId={pedido.id} cliente={pedido.cliente.nombre} />
                <Link className="ui-button-compact" href={`/pedidos/${pedido.id}/editar`}>Modificar entrega</Link>
                <form action={cancelarPedido}>
                  <input name="pedidoId" type="hidden" value={pedido.id} />
                  <ConfirmSubmitButton
                    className="ui-button-danger w-full gap-2"
                    title="Cancelar pedido"
                    description={`Se cancelará el pedido de ${pedido.cliente.nombre}. No afectará ventas ni créditos.`}
                    confirmLabel="Cancelar pedido"
                  >
                    <X aria-hidden="true" className="size-4" />
                    Cancelar
                  </ConfirmSubmitButton>
                </form>
              </div>
            </article>
          ))
        )}
        <Pagination basePath="/pedidos" page={page} q={q} totalPages={totalPages} />
      </section>
    </main>
  );
}
