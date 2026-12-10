import Link from "next/link";
import { notFound } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Banknote, CalendarDays, Check, ReceiptText, TrendingUp, Wallet } from "@/components/AppIcon";
import { NotebookTabs } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { db } from "@/lib/db";
import { formatCantidadVenta, formatTicketId, mediumDateFormatter, moneyFormatter } from "@/lib/formatters";
import { cambioPendienteVentas, saldoVenta, saldoVentas } from "@/lib/saldos";

export const dynamic = "force-dynamic";

const money = moneyFormatter;
const date = mediumDateFormatter;
const ticketId = formatTicketId;

export default async function HistorialClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const clienteId = Number(id);
  const cliente = Number.isInteger(clienteId)
    ? await db.cliente.findUnique({
        where: { id: clienteId },
        include: {
          ventas: {
            where: { estado: { not: "CANCELADA" } },
            include: { detalles: { include: { producto: true } }, pagos: true },
            orderBy: { fecha: "desc" }
          },
          pedidos: {
            include: { producto: true },
            orderBy: { fechaEntrega: "desc" }
          }
        }
      })
    : null;

  if (!cliente) notFound();

  const pagos = await db.pago.findMany({
    where: { venta: { clienteId: cliente.id, estado: { not: "CANCELADA" } } },
    include: { venta: { include: { detalles: { include: { producto: true } } } } },
    orderBy: { fecha: "desc" }
  });
  const totalComprado = cliente.ventas.reduce((sum, venta) => sum + Number(venta.total), 0);
  const totalPagado = pagos.reduce((sum, pago) => sum + Number(pago.monto), 0);
  const creditoPendiente = saldoVentas(cliente.ventas);
  const cambiosPendientes = cambioPendienteVentas(cliente.ventas);
  const pedidosPendientes = cliente.pedidos.filter((pedido) => pedido.estado === "PENDIENTE").length;
  const movimientos: {
    id: string;
    ventaId: number;
    fecha: Date;
    Icon: LucideIcon;
    titulo: string;
    detalle: string;
    monto: number;
    pendiente: number;
    mostrarNegativo: boolean;
    tono: string;
  }[] = [
    ...cliente.ventas.map((venta) => ({
      id: `venta-${venta.id}`,
      ventaId: venta.id,
      fecha: venta.fecha,
      Icon: venta.estado === "PAGADA" ? ReceiptText : ReceiptText,
      titulo: `${venta.estado === "PAGADA" ? "Venta" : "Crédito"} ticket ID ${ticketId(venta.id)}`,
      detalle: venta.detalles.length
        ? venta.detalles.map((detalle) => `${detalle.producto.nombre} · ${formatCantidadVenta(detalle.cantidad, detalle.piezasPorUnidad)}`).join(", ")
        : venta.observaciones || "Venta",
      monto: Number(venta.total),
      pendiente: saldoVenta(venta),
      mostrarNegativo: false,
      tono: venta.estado === "PAGADA" ? "text-[var(--primary)]" : "text-red-700"
    })),
    ...pagos.map((pago) => ({
      id: `pago-${pago.id}`,
      ventaId: pago.ventaId,
      fecha: pago.fecha,
      Icon: Check,
      titulo: `Pago ID ${ticketId(pago.id)} - ticket ID ${ticketId(pago.ventaId)}`,
      detalle: `${pago.metodo.toLowerCase()} - ${pago.venta.detalles.length
        ? pago.venta.detalles.map((detalle) => detalle.producto.nombre).join(", ")
        : pago.venta.observaciones || "Pago"}`,
      monto: -Number(pago.monto),
      pendiente: 0,
      mostrarNegativo: false,
      tono: "text-green-700"
    })),
    ...cliente.pedidos.map((pedido) => ({
      id: `pedido-${pedido.id}`,
      fecha: pedido.fechaEntrega,
      ventaId: 0,
      Icon: CalendarDays,
      titulo: `Pedido ${pedido.estado.toLowerCase()}`,
      detalle: `${pedido.producto.nombre} x ${pedido.piezas}`,
      monto: 0,
      pendiente: 0,
      mostrarNegativo: false,
      tono: pedido.estado === "PENDIENTE" ? "text-[var(--primary)]" : "text-[var(--text-muted)]"
    })),
    ...cliente.ventas
      .filter((venta) => venta.cambioPendiente && Number(venta.cambioMonto) > 0)
      .map((venta) => ({
        id: `cambio-${venta.id}`,
        ventaId: venta.id,
        fecha: venta.fecha,
        Icon: Wallet,
        titulo: `Cambio pendiente ticket ID ${ticketId(venta.id)}`,
        detalle: "Cambio por entregar al cliente",
        monto: Number(venta.cambioMonto),
        pendiente: 0,
        mostrarNegativo: true,
        tono: "text-red-700"
      }))
  ].sort((a, b) => b.fecha.getTime() - a.fecha.getTime() || a.id.localeCompare(b.id));

  const resumen: [LucideIcon, string, string, string][] = [
    [ReceiptText, "Comprado", money.format(totalComprado), ""],
    [Check, "Pagado", money.format(totalPagado), ""],
    [ReceiptText, "Crédito", money.format(creditoPendiente), ""],
    [Wallet, "Cambios", cambiosPendientes > 0 ? `-${money.format(cambiosPendientes)}` : money.format(0), "text-red-700"],
    [CalendarDays, "Pedidos", String(pedidosPendientes), ""]
  ];

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={NotebookTabs} accent={TrendingUp} tone="violet" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Historial de cliente</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">{cliente.nombre}</h1>
        </div>
        <Link className="ui-icon-button" href="/clientes" aria-label="Volver" title="Volver">
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3" aria-label="Resumen">
        {resumen.map(([Icon, label, value, tone]) => (
          <article className="rounded-[1.75rem] bg-white p-4 shadow-sm" key={label}>
            <Icon className="size-6 text-[var(--primary)]" aria-hidden="true" />
            <p className="ui-label">{label}</p>
            <p className={`mt-2 text-2xl font-bold ${tone || "text-[var(--brand)]"}`}>{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-3" aria-label="Movimientos">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
          <ReceiptText aria-hidden="true" className="size-5 text-[var(--primary)]" />
          Movimientos
        </h2>
        {movimientos.length === 0 ? (
          <p className="rounded-[1.75rem] bg-white p-4 text-[var(--text-muted)] shadow-sm">Todavía no hay movimientos registrados.</p>
        ) : (
          movimientos.map((movimiento) => (
            <article className="rounded-[1.75rem] bg-white p-4 shadow-sm" key={movimiento.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                    <movimiento.Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--text-main)]">{movimiento.titulo}</p>
                    <p className="text-sm text-[var(--text-main)]">{movimiento.detalle}</p>
                    <p className="ui-label">{date.format(movimiento.fecha)}</p>
                  </div>
                </div>
                {movimiento.monto !== 0 ? (
                  <p className={`shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-sm font-bold ${movimiento.tono}`}>
                    {movimiento.mostrarNegativo ? `-${money.format(Math.abs(movimiento.monto))}` : money.format(Math.abs(movimiento.monto))}
                  </p>
                ) : null}
              </div>
              {movimiento.pendiente > 0 ? (
                <div className="mt-3 flex justify-end">
                  <Link className="ui-button-compact gap-2" href={`/fiados/${movimiento.ventaId}/pago`}>
                    <Banknote aria-hidden="true" className="size-4" />
                    Registrar pago
                  </Link>
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>
    </main>
  );
}
