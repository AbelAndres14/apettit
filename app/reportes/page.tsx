import Link from "next/link";
import { EliminarVentaButton } from "@/app/ventas/EliminarVentaButton";
import {
  Banknote,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  CreditCard,
  HandCoins,
  Home,
  ReceiptText,
  Search,
  Wallet
} from "@/components/AppIcon";
import { formatCantidadVenta, formatMoney, formatPercent, formatTicketId, mediumDateFormatter, shortDateTimeFormatter } from "@/lib/formatters";
import { ChartNoAxesCombined, TrendingUp } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { obtenerReporteData } from "@/lib/reportes";
import { dateInputValue } from "@/lib/timezone";

export const dynamic = "force-dynamic";

function barWidth(value: number, max: number) {
  return `${max > 0 ? Math.max(6, Math.round((value / max) * 100)) : 0}%`;
}

export default async function ReportesPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const params = await searchParams;
  const {
    cambiosPendientes,
    cobrado,
    creditoGenerado,
    deudaTotal,
    efectivo,
    efectivoPct,
    listaDeudores,
    maxDia,
    maxPagoDia,
    pagosPorDia,
    pagosPorMetodo,
    pedidosPorEntregar,
    pedidosEntregados,
    piezasVendidas,
    since,
    ticketPromedio,
    totalCambiosPendientes,
    totalPorMetodo,
    totalVentas,
    until,
    ventas,
    ventasConCredito,
    ventasPorDia
  } = await obtenerReporteData(params);

  const pedidosEntregadosAgrupados = pedidosEntregados.reduce<Array<{
    clave: string;
    pedido: (typeof pedidosEntregados)[number];
    productos: (typeof pedidosEntregados)[number][];
  }>>((grupos, pedido) => {
    const clave = pedido.ventaId ? `venta-${pedido.ventaId}` : `pedido-${pedido.id}`;
    const grupo = grupos.find((item) => item.clave === clave);
    if (grupo) {
      grupo.productos.push(pedido);
    } else {
      grupos.push({ clave, pedido, productos: [pedido] });
    }
    return grupos;
  }, []);

  const corte = [
    ["Ventas registradas", formatMoney(totalVentas)],
    ["Pagos recibidos", formatMoney(cobrado)],
    ["Crédito generado", formatMoney(creditoGenerado)],
    ["Cambios pendientes", formatMoney(totalCambiosPendientes)],
    ["Pedidos por entregar", String(pedidosPorEntregar.length)],
    ["Pedidos entregados", String(pedidosEntregadosAgrupados.length)]
  ];

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={ChartNoAxesCombined} accent={TrendingUp} tone="violet" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Reportes</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Análisis</h1>
        </div>
        <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
          <Home aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <form className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm sm:grid-cols-[1fr_1fr_auto]" action="/reportes">
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="desde">
            Desde <CalendarDays aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" defaultValue={dateInputValue(since)} id="desde" name="desde" type="date" />
        </div>
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="hasta">
            Hasta <CalendarDays aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" defaultValue={dateInputValue(until)} id="hasta" name="hasta" type="date" />
        </div>
        <button className="ui-button-primary self-end gap-2 px-5" type="submit">
          <Search aria-hidden="true" className="size-5" />
          Aplicar
        </button>
      </form>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm" aria-label="Resumen de todo lo vendido">
        <div>
          <p className="ui-label">Resumen del periodo</p>
          <h2 className="text-xl font-bold text-[var(--brand)]">Todo lo vendido en tickets</h2>
          <p className="ui-label mt-1">Incluye tickets pagados, fiados y parcialmente pagados.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <article className="rounded-2xl bg-[var(--app-bg)] p-4">
            <p className="ui-label">Total vendido</p>
            <p className="mt-1 text-2xl font-bold text-[var(--brand)]">{formatMoney(totalVentas)}</p>
            <p className="ui-label">{ventas.length} tickets</p>
          </article>
          <article className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
            <p className="ui-label">Total cobrado</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">{formatMoney(cobrado)}</p>
            <p className="ui-label">Pagos registrados</p>
          </article>
          <article className="rounded-2xl bg-red-50 p-4 dark:bg-red-950/30">
            <p className="ui-label">Pendiente por cobrar</p>
            <p className="mt-1 text-2xl font-bold text-red-700 dark:text-red-300">{formatMoney(creditoGenerado)}</p>
            <p className="ui-label">Fiado o parcial</p>
          </article>
          <article className="rounded-2xl bg-[var(--app-bg)] p-4">
            <p className="ui-label">Piezas vendidas</p>
            <p className="mt-1 text-2xl font-bold text-[var(--brand)]">{piezasVendidas}</p>
            <p className="ui-label">En todos los tickets</p>
          </article>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3" aria-label="Resumen">
        <article className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <ReceiptText aria-hidden="true" className="size-6 text-[var(--primary)]" />
          <p className="ui-label">Ventas</p>
          <p className="mt-2 text-2xl font-bold text-[var(--brand)]">{formatMoney(totalVentas)}</p>
          <p className="ui-label">{ventas.length} tickets · {piezasVendidas} piezas</p>
        </article>
        <article className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <Banknote aria-hidden="true" className="size-6 text-[var(--primary)]" />
          <p className="ui-label">Cobrado</p>
          <p className="mt-2 text-2xl font-bold text-[var(--brand)]">{formatMoney(cobrado)}</p>
          <p className="ui-label">{formatPercent(cobrado, totalVentas)} del rango</p>
        </article>
        <article className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <Wallet aria-hidden="true" className="size-6 text-red-700" />
          <p className="ui-label">Crédito</p>
          <p className="mt-2 text-2xl font-bold text-[var(--brand)]">{formatMoney(creditoGenerado)}</p>
          <p className="ui-label">Total por cobrar {formatMoney(deudaTotal)}</p>
        </article>
        <article className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <HandCoins aria-hidden="true" className="size-6 text-amber-700" />
          <p className="ui-label">Cambios</p>
          <p className="mt-2 text-2xl font-bold text-[var(--brand)]">{formatMoney(totalCambiosPendientes)}</p>
          <p className="ui-label">Pendientes por entregar</p>
        </article>
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <CreditCard aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Cobrado vs crédito
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-[var(--app-bg)] p-4">
            <p className="ui-label">Ticket promedio</p>
            <p className="text-xl font-bold text-[var(--brand)]">{formatMoney(ticketPromedio)}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
            <p className="ui-label">Pagos recibidos</p>
            <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{formatMoney(cobrado)}</p>
          </div>
          <div className="rounded-2xl bg-red-50 p-4 dark:bg-red-950/30">
            <p className="ui-label">Tickets a crédito</p>
            <p className="text-xl font-bold text-red-700 dark:text-red-300">{ventasConCredito.length}</p>
            <p className="text-sm text-[var(--text-muted)]">{formatPercent(ventasConCredito.length, ventas.length)} del rango</p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <CalendarDays aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Ventas por día
        </h2>
        {ventasPorDia.length === 0 ? (
          <p className="ui-label">No hubo ventas en este rango.</p>
        ) : (
          ventasPorDia.map((item) => (
            <div className="grid gap-1" key={item.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[var(--text-muted)]">{item.label}</span>
                <strong>{formatMoney(item.total)}</strong>
              </div>
              <div className="h-3 rounded-full bg-[var(--primary-soft)]">
                <div className="h-3 rounded-full bg-[var(--primary)]" style={{ width: barWidth(item.total, maxDia) }} />
              </div>
            </div>
          ))
        )}
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <Banknote aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Pagos recibidos por periodo
        </h2>
        {pagosPorDia.length === 0 ? (
          <p className="ui-label">No hubo pagos en este rango.</p>
        ) : (
          pagosPorDia.map((item) => (
            <div className="grid gap-1" key={item.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[var(--text-muted)]">{item.label}</span>
                <strong>{formatMoney(item.total)}</strong>
              </div>
              <div className="h-3 rounded-full bg-emerald-100 dark:bg-emerald-950/40">
                <div className="h-3 rounded-full bg-emerald-600" style={{ width: barWidth(item.total, maxPagoDia) }} />
              </div>
            </div>
          ))
        )}
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <Check aria-hidden="true" className="size-5 text-emerald-700" />
          Pedidos entregados del periodo
        </h2>
        {pedidosEntregadosAgrupados.length === 0 ? (
          <p className="ui-label">No hay pedidos entregados en este rango.</p>
        ) : (
          pedidosEntregadosAgrupados.map((grupo) => {
            const pedido = grupo.pedido;
            const venta = pedido.venta;
            const total = venta ? Number(venta.total) : 0;
            const pagado = venta ? venta.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0) : 0;
            const saldo = Math.max(0, total - pagado);
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--app-bg)] p-4" key={grupo.clave}>
                <div className="min-w-0">
                  <strong className="block text-[var(--text-main)]">{pedido.cliente.nombre}</strong>
                  <div className="grid gap-1">
                    {grupo.productos.map((producto) => (
                      <span className="ui-label" key={producto.id}>• {producto.producto.nombre} · {formatCantidadVenta(producto.piezas, producto.piezasPorUnidad)}</span>
                    ))}
                  </div>
                </div>
                <div className="text-right text-sm">
                  <strong className={`block ${!venta || saldo > 0 ? "text-amber-700" : "text-emerald-700"}`}>{!venta ? "Sin venta" : saldo > 0 ? `Saldo ${formatMoney(saldo)}` : "Pagado"}</strong>
                  <span className="ui-label">{venta ? `Ticket ${formatTicketId(venta.id)}` : "Pedido entregado"}</span>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <CalendarDays aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Pedidos por entregar
        </h2>
        <p className="ui-label">Incluye las entregas pendientes dentro del rango seleccionado, aunque todavía no se hayan entregado.</p>
        {pedidosPorEntregar.length === 0 ? (
          <p className="ui-label">No hay pedidos pendientes por entregar en este rango.</p>
        ) : (
          pedidosPorEntregar.map((pedido) => {
            const venta = pedido.venta;
            const total = venta ? Number(venta.total) : Number(pedido.producto.precioVenta) * pedido.piezas;
            const pagado = venta ? venta.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0) : 0;
            const saldo = Math.max(0, total - pagado);
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--app-bg)] p-4" key={pedido.id}>
                <div className="min-w-0">
                  <strong className="block text-[var(--text-main)]">{pedido.cliente.nombre}</strong>
                  <span className="ui-label">{pedido.producto.nombre} · {formatCantidadVenta(pedido.piezas, pedido.piezasPorUnidad)} · Entrega {mediumDateFormatter.format(pedido.fechaEntrega)}</span>
                </div>
                <div className="text-right text-sm">
                  <strong className={`block ${!venta || saldo > 0 ? "text-amber-700" : "text-emerald-700"}`}>{venta ? `Total ${formatMoney(total)}` : `Estimado ${formatMoney(total)}`}</strong>
                  <span className="ui-label">{venta ? `Ticket ${formatTicketId(venta.id)} · Cobrado ${formatMoney(pagado)} · Saldo ${formatMoney(saldo)}` : "Sin ticket todavía"}</span>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <article className="grid gap-3">
          <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
            <ReceiptText aria-hidden="true" className="size-5 text-[var(--primary)]" />
            Todas las ventas del periodo
          </h2>
          {ventas.length === 0 ? (
            <p className="ui-label">Todavía no hay ventas en este rango.</p>
          ) : ventas.map((venta) => {
              const pagado = venta.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0);
              const saldo = Math.max(0, Number(venta.total) - pagado);
              return (
                <article className="grid gap-3 rounded-2xl bg-[var(--app-bg)] p-4" key={venta.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[var(--text-main)]">{venta.cliente.nombre}</h3>
                      <p className="ui-label">Ticket {formatTicketId(venta.id)} · {shortDateTimeFormatter.format(venta.fecha)}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-sm font-bold ${saldo > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                      {saldo > 0 ? "Pendiente" : "Pagada"}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-muted)]">
                    {venta.detalles.map((detalle) => `${detalle.producto.nombre} · ${formatCantidadVenta(detalle.cantidad, detalle.piezasPorUnidad)}`).join(", ") || venta.observaciones || "Venta"}
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div><span className="ui-label block">Total</span><strong>{formatMoney(Number(venta.total))}</strong></div>
                    <div><span className="ui-label block">Abonado</span><strong className="text-emerald-700">{formatMoney(pagado)}</strong></div>
                    <div><span className="ui-label block">Saldo</span><strong className={saldo > 0 ? "text-red-700" : "text-emerald-700"}>{formatMoney(saldo)}</strong></div>
                  </div>
                  <div className="flex justify-end">
                    <EliminarVentaButton
                      ventaId={venta.id}
                      total={formatMoney(Number(venta.total))}
                      redirectTo={`/reportes?desde=${dateInputValue(since)}&hasta=${dateInputValue(until)}`}
                    />
                  </div>
                </article>
              );
            })}
        </article>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <article className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
            <Wallet aria-hidden="true" className="size-5 text-red-700" />
            Clientes que más deben
          </h2>
          {listaDeudores.length === 0 ? (
            <p className="ui-label">No hay clientes con crédito pendiente.</p>
          ) : (
            listaDeudores.map((cliente) => (
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-2 last:border-b-0" key={cliente.nombre}>
                <span className="font-bold text-[var(--text-main)]">{cliente.nombre}</span>
                <strong className="rounded-full bg-red-50 px-3 py-1 text-red-700 dark:bg-red-950/30 dark:text-red-300">{formatMoney(cliente.total)}</strong>
              </div>
            ))
          )}
        </article>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <article className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
            <CreditCard aria-hidden="true" className="size-5 text-[var(--primary)]" />
            Forma de pago
          </h2>
          {totalPorMetodo <= 0 ? (
            <p className="ui-label">Todavía no hay pagos en este rango.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
              <div
                className="mx-auto grid size-36 place-items-center rounded-full"
                style={{ background: `conic-gradient(var(--primary) 0 ${efectivoPct}%, var(--brand) ${efectivoPct}% 100%)` }}
                aria-label={`Efectivo ${formatPercent(efectivo, totalPorMetodo)}, transferencia ${formatPercent(totalPorMetodo - efectivo, totalPorMetodo)}`}
              >
                <div className="grid size-24 place-items-center rounded-full bg-white text-center shadow-sm">
                  <span>
                    <strong className="block text-xl text-[var(--brand)]">{formatPercent(efectivo, totalPorMetodo)}</strong>
                    <span className="ui-label">Efectivo</span>
                  </span>
                </div>
              </div>
              <div className="grid gap-3">
                {pagosPorMetodo.map((item) => (
                  <div className="flex items-center justify-between gap-3" key={item.metodo}>
                    <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
                      <span className={`size-3 rounded-full ${item.metodo === "EFECTIVO" ? "bg-[var(--primary)]" : "bg-[var(--brand)]"}`} aria-hidden="true" />
                      {item.metodo === "EFECTIVO" ? "Efectivo" : "Transferencia"}
                    </span>
                    <span className="text-right text-sm">
                      <strong className="block">{formatMoney(item.total)}</strong>
                      <span className="ui-label">{formatPercent(item.total, totalPorMetodo)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>

        <article className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
            <HandCoins aria-hidden="true" className="size-5 text-amber-700" />
            Cambios pendientes
          </h2>
          {cambiosPendientes.length === 0 ? (
            <p className="ui-label">No tienes cambios pendientes por entregar.</p>
          ) : (
            cambiosPendientes.map((venta) => (
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-2 last:border-b-0" key={venta.id}>
                <span>
                  <strong className="block text-[var(--text-main)]">{venta.cliente.nombre}</strong>
                  <span className="ui-label">Ticket {formatTicketId(venta.id)}</span>
                </span>
                <strong className="rounded-full bg-amber-50 px-3 py-1 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
                  {formatMoney(venta.cambioMonto)}
                </strong>
              </div>
            ))
          )}
        </article>
      </section>

      <section className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <ReceiptText aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Corte del periodo
        </h2>
        <div className="grid gap-2">
          {corte.map(([label, value]) => (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--app-bg)] px-4 py-3" key={label}>
              <span className="text-sm font-bold text-[var(--text-main)]">{label}</span>
              <strong className="text-right text-[var(--brand)]">{value}</strong>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
