import Link from "next/link";
import { eliminarPedidoEntregadoAction } from "@/app/pedidos/actions";
import { ArrowLeft, Banknote, CalendarDays, Check, Home, Package, ReceiptText, Search } from "@/components/AppIcon";
import { PackageCheck } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";
import { Pagination } from "@/components/Pagination";
import { dayMonthYearFormatter, formatCantidadVenta, formatMoney, formatTicketId, shortDateTimeFormatter } from "@/lib/formatters";
import { obtenerPedidosEntregadosPage } from "@/lib/pedidos";

export const dynamic = "force-dynamic";
const pageSize = 8;

export default async function PedidosEntregadosPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const q = (params.q || "").trim();
  const page = Math.max(1, Number(params.page) || 1);
  const [pedidos, total] = await obtenerPedidosEntregadosPage(q, page, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={PackageCheck} accent={Check} tone="green" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Historial</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Ventas entregadas y pagos</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link className="ui-button-compact" href="/pedidos/entregados/eliminados">Eliminados</Link>
          <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
            <Home aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </header>

      <div className="flex items-center justify-between gap-3">
        <Link className="ui-button-secondary gap-2" href="/pedidos">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Pendientes
        </Link>
        <p className="ui-label">{total} {total === 1 ? "venta entregada" : "ventas entregadas"}</p>
      </div>

      <form className="flex gap-3 rounded-[1.75rem] bg-white p-3 shadow-sm" action="/pedidos/entregados">
        <input className="ui-input" defaultValue={q} name="q" placeholder="Buscar venta entregada" />
        <button className="ui-button-secondary min-h-14 px-4" type="submit" aria-label="Filtrar" title="Filtrar">
          <Search aria-hidden="true" className="size-5" />
        </button>
      </form>

      <section className="grid gap-4" aria-label="Ventas entregadas y pagos">
        {pedidos.length === 0 ? (
          <div className="rounded-[1.75rem] bg-white p-6 text-center shadow-sm">
            <Package className="mx-auto size-9 text-[var(--primary)]" aria-hidden="true" />
            <p className="mt-3 font-bold text-[var(--text-main)]">Todavía no hay ventas entregadas.</p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Cuando marques una venta como entregada aparecerá aquí con su ticket y pago.</p>
          </div>
        ) : pedidos.map((pedido) => {
            const venta = pedido.venta;
            const totalVenta = venta ? Number(venta.total) : 0;
            const pagado = venta ? venta.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0) : 0;
            const saldo = Math.max(0, totalVenta - pagado);
            const estadoPago = !venta ? "Sin venta" : saldo > 0 ? "Crédito pendiente" : "Pagado";
            const estadoClass = !venta || saldo > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700";
            const metodosPago = venta ? [...new Set(venta.pagos.map((pago) => pago.metodo))].map((metodo) => ({ EFECTIVO: "Efectivo", TRANSFERENCIA: "Transferencia", TARJETA: "Tarjeta", OTRO: "Otro" })[metodo]).join(", ") : "";

            return (
              <article className="grid gap-4 rounded-[1.75rem] bg-white p-5 shadow-sm" key={pedido.id}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-1 gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                      <Package className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-bold text-[var(--text-main)]">{pedido.cliente.nombre}</h2>
                      <div className="grid gap-1">
                        {pedido.productos.map((producto) => (
                          <p className="ui-label" key={producto.id}>{producto.nombre} · {formatCantidadVenta(producto.piezas, producto.piezasPorUnidad)}</p>
                        ))}
                      </div>
                      {pedido.notas ? <p className="mt-2 text-sm text-[var(--text-muted)]">{pedido.notas}</p> : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`block rounded-full px-3 py-1 text-sm font-bold ${estadoClass}`}>{estadoPago}</span>
                    {metodosPago ? <span className="ui-label mt-1 block">{metodosPago}</span> : null}
                  </div>
                </div>

                <div className="grid gap-3 rounded-[1.5rem] bg-[var(--app-bg)] p-4 text-sm sm:grid-cols-2">
                  <p className="inline-flex items-center gap-2"><CalendarDays className="size-4 text-[var(--primary)]" aria-hidden="true" /><span><span className="ui-label block">Entrega</span><strong>{dayMonthYearFormatter.format(pedido.fechaEntrega)}</strong></span></p>
                  <p className="inline-flex items-center gap-2"><Check className="size-4 text-emerald-700" aria-hidden="true" /><span><span className="ui-label block">Marcado entregado</span><strong>{pedido.entregadoEn ? shortDateTimeFormatter.format(pedido.entregadoEn) : "—"}</strong></span></p>
                </div>

                {venta ? (
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div><span className="ui-label block">Ticket</span><strong className="inline-flex items-center gap-1"><ReceiptText className="size-4" aria-hidden="true" />{formatTicketId(venta.id)}</strong></div>
                    <div><span className="ui-label block">Total</span><strong>{formatMoney(totalVenta)}</strong></div>
                    <div><span className="ui-label block">{saldo > 0 ? "Saldo" : "Abonado"}</span><strong className={saldo > 0 ? "text-red-700" : "text-emerald-700"}>{formatMoney(saldo > 0 ? saldo : pagado)}</strong></div>
                  </div>
                ) : (
                  <p className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]"><Banknote className="size-4" aria-hidden="true" />Pedido entregado sin venta asociada.</p>
                )}
                {venta && saldo > 0 ? <Link className="ui-button-compact w-full gap-2 sm:w-fit" href={`/fiados/${venta.id}/pago?volver=entregados`}><Banknote aria-hidden="true" className="size-4" />Registrar pago</Link> : null}
                <form action={eliminarPedidoEntregadoAction}>
                  <input name="pedidoId" type="hidden" value={pedido.id} />
                  <input name="confirmacion" type="hidden" value="CONFIRMAR" />
                  <ConfirmSubmitButton className="ui-button-danger w-full gap-2 sm:w-fit" title="Eliminar pedido entregado" description={`El pedido de ${pedido.cliente.nombre} se moverá al historial y podrás recuperarlo después.`} confirmLabel="Eliminar pedido">Eliminar</ConfirmSubmitButton>
                </form>
              </article>
            );
          })}
        <Pagination basePath="/pedidos/entregados" page={page} q={q} totalPages={totalPages} />
      </section>
    </main>
  );
}
