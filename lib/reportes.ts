import { db } from "./db";
import { EstadoPedido } from "@prisma/client";
import { shortDayFormatter } from "./formatters";
import { saldoVenta, saldoVentas } from "./saldos";
import { dateInputValue, parseDateInput } from "./timezone";
import { totalPiezasDetalle } from "./unidades-producto";

export async function obtenerReporteData(params: { desde?: string; hasta?: string }) {
  const defaultHasta = new Date();
  const defaultDesde = new Date();
  defaultDesde.setDate(defaultHasta.getDate() - 13);

  const since = parseDateInput(params.desde, defaultDesde);
  const until = parseDateInput(params.hasta, defaultHasta, true);
  const days = Math.max(1, Math.min(60, Math.ceil((until.getTime() - since.getTime()) / 86400000) + 1));
  const range = { gte: since, lte: until };

  const [ventas, pagos, detalles, ventasPendientes, cambiosPendientes, pedidosEntregados, pedidosPorEntregar] = await Promise.all([
    db.venta.findMany({
      where: { fecha: range, estado: { not: "CANCELADA" } },
      include: { cliente: true, pagos: true, detalles: { include: { producto: true } } },
      orderBy: { fecha: "asc" }
    }),
    db.pago.findMany({ where: { fecha: range, venta: { estado: { not: "CANCELADA" } } }, orderBy: { fecha: "asc" } }),
    db.detalleVenta.findMany({
      where: { venta: { fecha: range, estado: { not: "CANCELADA" } } }
    }),
    db.venta.findMany({
      where: { estado: { in: ["FIADA", "PARCIAL"] } },
      include: { cliente: true, pagos: true }
    }),
    db.venta.findMany({
      where: { cambioPendiente: true, cambioMonto: { gt: 0 }, estado: { not: "CANCELADA" } },
      include: { cliente: true },
      orderBy: { fecha: "asc" },
      take: 8
    }),
    db.pedido.findMany({
      where: { estado: EstadoPedido.ENTREGADO, entregadoEn: range },
      include: { cliente: true, producto: true, venta: { include: { pagos: true } } },
      orderBy: { entregadoEn: "desc" },
      take: 100
    }),
    db.pedido.findMany({
      where: {
        fechaEntrega: range,
        estado: EstadoPedido.PENDIENTE,
        OR: [{ ventaId: null }, { venta: { estado: { not: "CANCELADA" } } }]
      },
      include: { cliente: true, producto: true, venta: { include: { pagos: true } } },
      orderBy: [{ fechaEntrega: "asc" }, { fechaPedido: "asc" }],
      take: 100
    })
  ]);

  const totalVentas = ventas.reduce((sum, venta) => sum + Number(venta.total), 0);
  const cobrado = pagos.reduce((sum, pago) => sum + Number(pago.monto), 0);
  const piezasVendidas = detalles.reduce((sum, detalle) => sum + totalPiezasDetalle(detalle), 0);
  const creditoGenerado = saldoVentas(ventas);
  const deudaTotal = saldoVentas(ventasPendientes);
  const totalCambiosPendientes = cambiosPendientes.reduce((sum, venta) => sum + Number(venta.cambioMonto), 0);
  const ticketPromedio = ventas.length ? totalVentas / ventas.length : 0;
  const ventasConCredito = ventas.filter((venta) => venta.estado === "FIADA" || venta.estado === "PARCIAL");

  const ventasPorDia = Array.from({ length: days }, (_, i) => {
    const date = new Date(since);
    date.setDate(since.getDate() + i);
    const key = dateInputValue(date);
    const ventasDia = ventas.filter((venta) => dateInputValue(venta.fecha) === key);
    const total = ventasDia.reduce((sum, venta) => sum + Number(venta.total), 0);
    return { label: shortDayFormatter.format(date), total };
  }).filter((item) => item.total > 0);
  const maxDia = Math.max(...ventasPorDia.map((item) => item.total), 0);

  const pagosPorDia = Array.from({ length: days }, (_, i) => {
    const date = new Date(since);
    date.setDate(since.getDate() + i);
    const key = dateInputValue(date);
    const pagosDia = pagos.filter((pago) => dateInputValue(pago.fecha) === key);
    const total = pagosDia.reduce((sum, pago) => sum + Number(pago.monto), 0);
    return { label: shortDayFormatter.format(date), total };
  }).filter((item) => item.total > 0);
  const maxPagoDia = Math.max(...pagosPorDia.map((item) => item.total), 0);

  const pagosPorMetodo = ["EFECTIVO", "TRANSFERENCIA"].map((metodo) => ({
    metodo,
    total: pagos.filter((pago) => pago.metodo === metodo).reduce((sum, pago) => sum + Number(pago.monto), 0)
  }));
  const totalPorMetodo = pagosPorMetodo.reduce((sum, item) => sum + item.total, 0);
  const efectivo = pagosPorMetodo.find((item) => item.metodo === "EFECTIVO")?.total || 0;
  const efectivoPct = totalPorMetodo > 0 ? Math.round((efectivo / totalPorMetodo) * 100) : 0;

  const deudores = new Map<string, number>();
  for (const venta of ventasPendientes) {
    const pendiente = saldoVenta(venta);
    if (pendiente > 0) deudores.set(venta.cliente.nombre, (deudores.get(venta.cliente.nombre) || 0) + pendiente);
  }
  const listaDeudores = [...deudores.entries()]
    .map(([nombre, total]) => ({ nombre, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  return {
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
  };
}
