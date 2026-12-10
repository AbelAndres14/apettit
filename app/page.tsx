import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { logout } from "@/app/login/actions";
import { ConfigAccordionItem } from "@/app/configuracion/ConfigAccordionItem";
import { CalendarClock, CalendarDays, ChevronRight, ContactRound, CreditCard, HandCoins, LogOut, Package, Plus, Sparkles, Store, Users, Wallet } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { getConfiguracion } from "@/lib/configuracion";
import { db } from "@/lib/db";
import { formatCantidadVenta, formatMoney, formatPercent, formatPiezas, mediumDateFormatter } from "@/lib/formatters";
import { appDateFormatter, dateInputValue, todayRange } from "@/lib/timezone";
import { obtenerPiezasVendidas } from "@/lib/ventas";
import { obtenerPedidosPage } from "@/lib/pedidos";
import { EntregarPedidoForm } from "@/components/EntregarPedidoForm";

export const dynamic = "force-dynamic";

const calendarDayFormatter = appDateFormatter({ day: "numeric" });
const calendarMonthFormatter = appDateFormatter({ month: "long", year: "numeric" });

export default async function HomePage() {
  const rangoHoy = todayRange();
  const [config, clientes, productos, cambiosPendientes, piezasHoy, cobradoHoy, pagosHoy, [pedidos, totalPedidos]] = await Promise.all([
    getConfiguracion(),
    db.cliente.count({ where: { activo: true } }),
    db.producto.count({ where: { activo: true } }),
    db.venta.aggregate({
      where: { cambioPendiente: true, estado: { not: "CANCELADA" } },
      _sum: { cambioMonto: true }
    }),
    obtenerPiezasVendidas({ fecha: rangoHoy, estado: { not: "CANCELADA" } }),
    db.pago.aggregate({
      where: { fecha: rangoHoy, venta: { estado: { not: "CANCELADA" } } },
      _sum: { monto: true }
    }),
    db.pago.groupBy({
      by: ["metodo"],
      where: { fecha: rangoHoy, venta: { estado: { not: "CANCELADA" } } },
      _sum: { monto: true }
    }),
    obtenerPedidosPage("", 1, 100)
  ]);

  const pedidosCalendario = pedidos;
  const pedidosProximos = pedidosCalendario.filter((pedido) => pedido.fechaEntrega >= rangoHoy.gte);
  const pedidosBase = pedidosProximos.length > 0 ? pedidosProximos : pedidosCalendario;
  const fechaProximaClave = pedidosBase[0] ? dateInputValue(pedidosBase[0].fechaEntrega) : null;
  const pedidosDisponibles = fechaProximaClave
    ? pedidosBase.filter((pedido) => dateInputValue(pedido.fechaEntrega) === fechaProximaClave)
    : [];
  const pedidosVisibles = pedidosDisponibles;
  const pedidosRestantes = Math.max(0, totalPedidos - pedidosVisibles.length);

  const inicioMes = new Date(rangoHoy.gte.getFullYear(), rangoHoy.gte.getMonth(), 1);
  const hoyClave = dateInputValue(rangoHoy.gte);
  const calendario = Array.from({ length: 42 }, (_, index) => {
    const dia = new Date(inicioMes);
    dia.setDate(1 + index - inicioMes.getDay());
    const clave = dateInputValue(dia);
    return {
      clave,
      numero: calendarDayFormatter.format(dia),
      mesActual: dia.getMonth() === inicioMes.getMonth() && dia.getFullYear() === inicioMes.getFullYear(),
      esHoy: clave === hoyClave,
      pedidos: pedidosCalendario.filter((pedido) => dateInputValue(pedido.fechaEntrega) === clave)
    };
  });
  const nombreMes = calendarMonthFormatter.format(inicioMes);
  const entregasMes = calendario.filter((dia) => dia.mesActual).reduce((total, dia) => total + dia.pedidos.length, 0);

  const metrics: [LucideIcon, string, string, string][] = [
    [CalendarDays, "Pedidos agendados", String(totalPedidos), "Encargos pendientes de entregar"],
    [Wallet, "Cambios que debo", formatMoney(Number(cambiosPendientes._sum.cambioMonto || 0)), "Cambio pendiente por entregar"]
  ];
  const resumenCatalogo: [LucideIcon, string, string][] = [
    [Users, "Clientes", clientes.toString()],
    [Package, "Productos", productos.toString()]
  ];
  const quickLinks = [
    { icon: CalendarClock, accent: Plus, tone: "teal" as const, title: "Agendar venta", description: "Programa entregas", href: "/pedidos" },
    { icon: ContactRound, accent: Sparkles, tone: "blue" as const, title: "Clientes", description: "Alta y consulta", href: "/clientes" }
  ];
  const ventasHoy: [LucideIcon, string, string][] = [
    [Package, "Total de piezas", formatPiezas(piezasHoy)],
    [HandCoins, "Cobrado", formatMoney(Number(cobradoHoy._sum.monto || 0))],
    [CalendarDays, "Pedidos", String(totalPedidos)]
  ];

  const pagosHoyPorMetodo = pagosHoy.map((item) => ({
    metodo: item.metodo,
    total: Number(item._sum.monto || 0)
  }));
  const totalHoyPorMetodo = pagosHoyPorMetodo.reduce((sum, item) => sum + item.total, 0);
  const efectivo = pagosHoyPorMetodo.find((item) => item.metodo === "EFECTIVO")?.total || 0;
  const efectivoPct = totalHoyPorMetodo > 0 ? Math.round((efectivo / totalHoyPorMetodo) * 100) : 0;

  const percentText = formatPercent;

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-3xl bg-[var(--primary-soft)] shadow-sm">
          {config.logoDataUrl ? (
            <Image alt={config.negocioNombre} className="size-16 object-cover" height={64} src={config.logoDataUrl} unoptimized width={64} />
          ) : (
            <Store aria-label="Sin logo configurado" className="size-8 text-[var(--primary)]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="ui-label">Hola, lista para vender</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">{config.negocioNombre}</h1>
        </div>
        <form action={logout}>
          <button className="ui-icon-button" aria-label="Salir" title="Salir" type="submit">
            <LogOut aria-hidden="true" className="size-6" />
          </button>
        </form>
      </header>

      <details className="rounded-[2rem] bg-white p-5 shadow-sm" aria-label="Calendario de entregas">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
              <CalendarDays className="size-6" />
            </span>
            <h2 className="truncate text-xl font-bold text-[var(--brand)]">Calendario de entregas</h2>
          </div>
          <span className="ui-icon-button size-10 shrink-0" aria-hidden="true">
            <ChevronRight className="size-5" />
          </span>
        </summary>

        <div className="mt-4 grid gap-4">
          <div className="flex items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-4">
            <div>
              <p className="ui-label">{nombreMes}</p>
              <p className="text-sm text-[var(--text-muted)]">Pedidos pendientes por fecha</p>
            </div>
            <Link className="text-sm font-bold text-[var(--primary)]" href="/pedidos">Ver pedidos</Link>
          </div>

          <div className="w-full pb-1">
            <div className="w-full overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--border-soft)]">
              <div className="grid grid-cols-7 gap-px">
                {["Dom", "Lun", "Mar", "Mi\u00e9", "Jue", "Vie", "S\u00e1b"].map((dia) => (
                  <div className="min-w-0 bg-[var(--app-bg)] px-1 py-2 text-center text-[9px] font-extrabold uppercase text-[var(--text-muted)] sm:px-2 sm:text-[10px]" key={dia}>{dia}</div>
                ))}
                {calendario.map((dia) => (
                  <div className={dia.esHoy ? "min-h-20 min-w-0 bg-[var(--primary)] p-1 text-white sm:min-h-24 sm:p-2" : dia.mesActual ? "min-h-20 min-w-0 bg-white p-1 sm:min-h-24 sm:p-2" : "min-h-20 min-w-0 bg-[var(--app-bg)] p-1 text-[var(--text-muted)] sm:min-h-24 sm:p-2"} key={dia.clave}>
                    <div className="flex items-center justify-between gap-1">
                      <span className={dia.esHoy ? "grid size-6 place-items-center rounded-full bg-white text-xs font-extrabold text-[var(--primary)] sm:size-7 sm:text-sm" : dia.mesActual ? "text-xs font-extrabold text-[var(--brand)] sm:text-sm" : "text-xs font-bold opacity-50 sm:text-sm"}>{dia.numero}</span>
                      {dia.pedidos.length > 0 ? <span className={dia.esHoy ? "rounded-full bg-white/20 px-1 py-0.5 text-[9px] font-bold" : "rounded-full bg-[var(--primary-soft)] px-1 py-0.5 text-[9px] font-bold text-[var(--primary)]"}>{dia.pedidos.length}</span> : null}
                    </div>
                    <div className="mt-2 grid gap-1">
                      {dia.pedidos.slice(0, 2).map((pedido) => (
                        <p className={dia.esHoy ? "min-w-0 truncate rounded-lg bg-white/20 px-1 py-1 text-[9px] font-bold" : "min-w-0 truncate rounded-lg bg-[var(--app-bg)] px-1 py-1 text-[9px] font-bold text-[var(--text-main)]"} key={pedido.id} title={pedido.cliente.nombre}>
                          {pedido.cliente.nombre}
                        </p>
                      ))}
                      {dia.pedidos.length > 2 ? <p className={dia.esHoy ? "text-center text-[10px] font-bold text-white/80" : "text-center text-[10px] font-bold text-[var(--primary)]"}>+{dia.pedidos.length - 2}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
              <span className="size-2.5 rounded-full bg-[var(--primary)]" aria-hidden="true" />
              {entregasMes} entregas programadas este mes
            </p>
            <Link className="text-sm font-bold text-[var(--primary)]" href="/pedidos">Ver todos los pedidos</Link>
          </div>
        </div>
      </details>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Para atender ahora">
        {metrics.map(([Icon, label, value, hint]) => (
          <article className="rounded-[1.75rem] border border-red-100 bg-red-50 p-4 shadow-sm" key={label}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                <Icon className="size-6" />
              </span>
              <div className="min-w-0">
                <p className="ui-label">{label}</p>
                <p className="text-2xl font-bold text-[var(--brand)]">{value}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-[var(--text-muted)]">{hint}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm" aria-label="Pedidos por entregar">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
              <CalendarDays className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="ui-label">{pedidosBase[0] ? `Próxima entrega: ${mediumDateFormatter.format(pedidosBase[0].fechaEntrega)}` : "Próximas entregas"}</p>
              <h2 className="truncate text-xl font-bold text-[var(--brand)]">Pedidos de esa fecha</h2>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-extrabold text-[var(--primary)]">{pedidosVisibles.length} {pedidosVisibles.length === 1 ? "pedido" : "pedidos"}</span>
        </div>
        {pedidosVisibles.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No hay pedidos por entregar.</p> : pedidosVisibles.map((pedido) => {
          const estadoEntrega = pedido.fechaEntrega < rangoHoy.gte ? "Atrasado" : pedido.fechaEntrega <= rangoHoy.lte ? "Para hoy" : "Próxima entrega";
          return (
            <article className="relative grid gap-3 overflow-hidden rounded-[1.5rem] border border-[var(--border-soft)] bg-[var(--app-bg)] p-4" key={pedido.id}>
              <span className={`absolute inset-y-0 left-0 w-1 ${estadoEntrega === "Atrasado" ? "bg-red-500" : "bg-[var(--primary)]"}`} aria-hidden="true" />
              <div className="flex items-start justify-between gap-3 pl-1">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white text-[var(--primary)] shadow-sm" aria-hidden="true">
                    <Package className="size-5" />
                  </span>
                  <div className="min-w-0">
                  <h3 className="font-bold text-[var(--text-main)]">{pedido.cliente.nombre}</h3>
                  <div className="grid gap-1">
                    {pedido.productos.map((producto) => (
                      <p className="text-sm text-[var(--text-muted)]" key={producto.id}>{producto.nombre} · {formatCantidadVenta(producto.piezas, producto.piezasPorUnidad)}</p>
                    ))}
                  </div>
                </div>
                </div>
                <p className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${estadoEntrega === "Atrasado" ? "bg-red-50 text-red-700" : "bg-[var(--primary-soft)] text-[var(--primary)]"}`}>{estadoEntrega}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pl-1 pt-3">
                <p className="text-sm font-bold text-[var(--brand)]">Entrega: {mediumDateFormatter.format(pedido.fechaEntrega)}</p>
                <Link className="text-sm font-bold text-[var(--primary)]" href={`/pedidos/${pedido.id}/editar?volver=inicio`}>Modificar fecha</Link>
              </div>
              {pedido.notas ? <p className="pl-1 text-sm text-[var(--text-muted)]">{pedido.notas}</p> : null}
              <div className="pl-1"><EntregarPedidoForm pedidoId={pedido.id} cliente={pedido.cliente.nombre} inicio /></div>
            </article>
          );
        })}
        <div className="grid gap-2 sm:grid-cols-2">
          <Link className="ui-button-secondary min-h-12 w-full justify-between rounded-2xl px-4 text-sm" href="/pedidos">
            <span>{pedidosRestantes > 0 ? `Ver pedidos · ${pedidosRestantes} más` : "Ver todos los pedidos"}</span>
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
          <Link className="ui-button-secondary min-h-12 w-full justify-between rounded-2xl px-4 text-sm" href="/pedidos/entregados">
            <span>Entregados y pagos</span>
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-[1.75rem] bg-white p-3 shadow-sm" aria-label="Resumen de catálogo">
        {resumenCatalogo.map(([Icon, label, value]) => (
          <div className="flex items-center gap-3 rounded-[1.25rem] bg-[var(--app-bg)] p-3" key={label}>
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-[var(--text-muted)]">{label}</p>
              <p className="text-lg font-bold text-[var(--brand)]">{value}</p>
            </div>
          </div>
        ))}
      </section>

      <ConfigAccordionItem defaultOpen description="Resumen del día en curso." title="Ventas de hoy">
        <div className="grid gap-3">
          {ventasHoy.map(([Icon, label, value]) => (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] bg-[var(--app-bg)] p-4 shadow-sm" key={label}>
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                  <Icon className="size-6" />
                </span>
                <p className="font-bold text-[var(--text-main)]">{label}</p>
              </div>
              <p className="text-xl font-bold text-[var(--brand)]">{value}</p>
            </div>
          ))}
        </div>
        <section className="mt-4 grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-2 text-lg font-bold text-[var(--brand)]">
            <CreditCard className="size-5 text-[var(--primary)]" />
            Forma de pago
          </h3>
          {totalHoyPorMetodo <= 0 ? (
            <p className="ui-label">Sin pagos hoy.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
              <div
                className="mx-auto grid size-36 place-items-center rounded-full"
                style={{ background: `conic-gradient(var(--primary) 0 ${efectivoPct}%, var(--brand) ${efectivoPct}% 100%)` }}
                aria-label={`Efectivo ${percentText(efectivo, totalHoyPorMetodo)}, transferencia ${percentText(totalHoyPorMetodo - efectivo, totalHoyPorMetodo)}`}
              >
                <div className="grid size-24 place-items-center rounded-full bg-white text-center shadow-sm">
                  <span>
                    <strong className="block text-xl text-[var(--brand)]">{percentText(efectivo, totalHoyPorMetodo)}</strong>
                    <span className="ui-label">Efectivo</span>
                  </span>
                </div>
              </div>
              <div className="grid gap-3">
                {pagosHoyPorMetodo.map((item) => (
                  <div className="flex items-center justify-between gap-3" key={item.metodo}>
                    <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
                      <span className={`size-3 rounded-full ${item.metodo === "EFECTIVO" ? "bg-[var(--primary)]" : "bg-[var(--brand)]"}`} />
                      {item.metodo === "EFECTIVO" ? "Efectivo" : "Transferencia"}
                    </span>
                    <span className="text-right text-sm">
                      <strong className="block">{formatMoney(item.total)}</strong>
                      <span className="ui-label">{percentText(item.total, totalHoyPorMetodo)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </ConfigAccordionItem>

      <section className="grid gap-3" aria-label="Accesos rapidos">
        <h2 className="text-xl font-bold text-[var(--brand)]">Atajos</h2>
        {quickLinks.map(({ icon, accent, tone, title, description, href }) => (
          <Link className="quick-link-card flex min-h-20 items-center gap-4 rounded-[1.75rem] bg-white p-4 shadow-sm transition duration-150 active:scale-[0.99]" href={href} key={href}>
            <SectionIcon icon={icon} accent={accent} tone={tone} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-[var(--text-main)]">{title}</span>
              <span className="ui-label block">{description}</span>
            </span>
            <span className="menu-link-arrow" aria-hidden="true"><ChevronRight className="size-5" /></span>
          </Link>
        ))}
      </section>
    </main>
  );
}
