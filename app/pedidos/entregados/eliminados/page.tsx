import Link from "next/link";
import { restaurarPedidoEntregadoAction } from "@/app/pedidos/actions";
import { ArrowLeft, CalendarDays, Search, Trash2 } from "@/components/AppIcon";
import { ArchiveX } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { Pagination } from "@/components/Pagination";
import { obtenerPedidosEntregadosEliminadosPage } from "@/lib/pedidos";
import { dayMonthYearFormatter, formatCantidadVenta, shortDateTimeFormatter } from "@/lib/formatters";

export const dynamic = "force-dynamic";
const pageSize = 8;

export default async function PedidosEntregadosEliminadosPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const q = (params.q || "").trim();
  const page = Math.max(1, Number(params.page) || 1);
  const [pedidos, total] = await obtenerPedidosEntregadosEliminadosPage(q, page, pageSize);

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={ArchiveX} accent={Trash2} tone="rose" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Historial</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Pedidos eliminados</h1>
        </div>
        <Link className="ui-button-secondary gap-2" href="/pedidos/entregados"><ArrowLeft aria-hidden="true" className="size-4" />Entregados</Link>
      </header>

      <p className="text-sm text-[var(--text-muted)]">Aquí quedan los pedidos entregados que quitaste. Puedes recuperarlos cuando lo necesites.</p>

      <form className="flex gap-3 rounded-[1.75rem] bg-white p-3 shadow-sm" action="/pedidos/entregados/eliminados">
        <input className="ui-input" defaultValue={q} name="q" placeholder="Buscar pedido eliminado" />
        <button className="ui-button-secondary min-h-14 px-4" type="submit" aria-label="Filtrar" title="Filtrar"><Search aria-hidden="true" className="size-5" /></button>
      </form>

      <section className="grid gap-4" aria-label="Pedidos entregados eliminados">
        {pedidos.length === 0 ? <p className="rounded-[1.75rem] bg-white p-5 text-[var(--text-muted)] shadow-sm">No hay pedidos eliminados.</p> : pedidos.map((pedido) => (
          <article className="grid gap-3 rounded-[1.75rem] bg-white p-5 shadow-sm" key={pedido.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-bold text-[var(--text-main)]">{pedido.cliente.nombre}</h2>
                <div className="grid gap-1">
                  {pedido.productos.map((producto) => (
                    <p className="ui-label" key={producto.id}>{producto.nombre} · {formatCantidadVenta(producto.piezas, producto.piezasPorUnidad)}</p>
                  ))}
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700">Eliminado</span>
            </div>
            <div className="grid gap-2 rounded-2xl bg-[var(--app-bg)] p-3 text-sm sm:grid-cols-2">
              <p className="inline-flex items-center gap-2"><CalendarDays className="size-4 text-[var(--primary)]" aria-hidden="true" /><span><span className="ui-label block">Entrega</span><strong>{dayMonthYearFormatter.format(pedido.fechaEntrega)}</strong></span></p>
              <p><span className="ui-label block">Se entregó</span><strong>{pedido.entregadoEn ? shortDateTimeFormatter.format(pedido.entregadoEn) : "—"}</strong></p>
            </div>
            <form action={restaurarPedidoEntregadoAction}>
              <input name="pedidoId" type="hidden" value={pedido.id} />
              <button className="ui-button-secondary w-full gap-2" type="submit">Recuperar pedido</button>
            </form>
          </article>
        ))}
        <Pagination basePath="/pedidos/entregados/eliminados" page={page} q={q} totalPages={Math.max(1, Math.ceil(total / pageSize))} />
      </section>
    </main>
  );
}
