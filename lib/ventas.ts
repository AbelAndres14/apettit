import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { piezasPorUnidadProducto, totalPiezasDetalle } from "./unidades-producto";

export type RegistrarVentaLinea = { productoId: number; piezas: number; pedidoId?: number };

type RegistrarVentaInput = {
  clienteId: number;
  productoId: number;
  piezas: number;
  lineas?: RegistrarVentaLinea[];
  pedidoIds?: number[];
  estado: "PAGADA" | "FIADA";
  metodoPago?: "EFECTIVO" | "TRANSFERENCIA";
  cambioPendiente?: boolean;
  montoRecibido?: number;
  fecha?: Date;
  fechaEntrega?: Date;
  pedidoId?: number;
  abonoInicial?: number;
};

export async function registrarVenta({ clienteId, productoId, piezas, lineas: lineasEntrada, pedidoIds: pedidoIdsEntrada, estado, metodoPago = "EFECTIVO", cambioPendiente = false, montoRecibido = 0, fecha, fechaEntrega, pedidoId, abonoInicial = 0 }: RegistrarVentaInput) {
  const lineas = lineasEntrada?.length ? lineasEntrada : [{ productoId, piezas, pedidoId }];
  const pedidoIds = pedidoIdsEntrada?.length ? pedidoIdsEntrada : lineas.flatMap((linea) => linea.pedidoId ? [linea.pedidoId] : []);
  const productos = await db.producto.findMany({ where: { id: { in: lineas.map((linea) => linea.productoId) } } });
  if (productos.length !== new Set(lineas.map((linea) => linea.productoId)).size) throw new Error("Uno de los productos ya no está disponible.");
  const productosPorId = new Map(productos.map((producto) => [producto.id, producto]));
  const detalles = lineas.map((linea) => {
    const producto = productosPorId.get(linea.productoId);
    if (!producto || !Number.isInteger(linea.piezas) || linea.piezas <= 0) throw new Error("Los productos y cantidades de la venta no son válidos.");
    const precioUnitario = Number(producto.precioVenta);
    const costoUnitario = Number(producto.costo);
    return {
      producto,
      productoId: producto.id,
      cantidad: linea.piezas,
      piezasPorUnidad: piezasPorUnidadProducto(producto.nombre),
      precioUnitario,
      costoUnitario,
      subtotal: Math.round(precioUnitario * linea.piezas * 100) / 100
    };
  });
  const total = Math.round(detalles.reduce((suma, detalle) => suma + detalle.subtotal, 0) * 100) / 100;
  const costoTotal = Math.round(detalles.reduce((suma, detalle) => suma + detalle.costoUnitario * detalle.cantidad, 0) * 100) / 100;
  if (!Number.isFinite(abonoInicial) || abonoInicial < 0 || abonoInicial > total) throw new Error("El abono debe estar entre cero y el total de la venta.");
  const abono = Math.round(abonoInicial * 100) / 100;
  const montoPagado = estado === "PAGADA" ? total : abono;
  const estadoFinal = estado === "PAGADA" || abono === total ? "PAGADA" : abono > 0 ? "PARCIAL" : "FIADA";
  const cambioMonto = estado === "PAGADA" && metodoPago === "EFECTIVO" && cambioPendiente ? Math.max(0, montoRecibido - total) : 0;

  return db.$transaction(async (tx) => {
    const pedidos = pedidoIds.length ? await tx.pedido.findMany({ where: { id: { in: pedidoIds }, estado: "PENDIENTE", ventaId: null, clienteId }, include: { producto: true } }) : [];
    if (pedidoIds.length !== pedidos.length || (pedidoIds.length > 0 && pedidoIds.length !== lineas.length)) throw new Error("El pedido ya fue registrado o sus datos no coinciden. Vuelve a abrirlo desde Pedidos.");
    for (const linea of lineas) {
      if (linea.pedidoId) {
        const pedidoRelacionado = pedidos.find((item) => item.id === linea.pedidoId);
        if (!pedidoRelacionado || pedidoRelacionado.productoId !== linea.productoId || pedidoRelacionado.piezas !== linea.piezas) throw new Error("Los productos del pedido ya cambiaron. Vuelve a abrirlo desde Pedidos.");
      }
    }
    const venta = await tx.venta.create({
      data: {
        clienteId,
        fecha,
        estado: estadoFinal,
        subtotal: total,
        total,
        costoTotal,
        utilidadTotal: total - costoTotal,
        cambioPendiente: cambioMonto > 0,
        cambioMonto,
        observaciones: `${estado === "FIADA" ? "Crédito" : "Venta"}: ${detalles.map((detalle) => detalle.producto.nombre).join(", ")}`,
        detalles: {
          create: detalles.map((detalle) => ({
            productoId: detalle.productoId,
            cantidad: detalle.cantidad,
            piezasPorUnidad: detalle.piezasPorUnidad,
            precioUnitario: detalle.precioUnitario,
            costoUnitario: detalle.costoUnitario,
            subtotal: detalle.subtotal
          }))
        },
        pagos: montoPagado > 0 ? { create: { monto: montoPagado, metodo: metodoPago, fecha: fecha || new Date() } } : undefined
      }
    });
    if (pedidos.length) {
      await tx.pedido.updateMany({ where: { id: { in: pedidos.map((item) => item.id) }, estado: "PENDIENTE", ventaId: null }, data: { ventaId: venta.id, fechaEntrega: fechaEntrega ?? pedidos[0].fechaEntrega } });
    } else if (fechaEntrega) {
      const grupoId = lineas.length > 1 ? randomUUID() : null;
      await tx.pedido.createMany({ data: detalles.map((detalle) => ({ clienteId, productoId: detalle.productoId, piezas: detalle.cantidad, piezasPorUnidad: detalle.piezasPorUnidad, fechaEntrega, grupoId, ventaId: venta.id })) });
    }
    return venta;
  });
}

export async function obtenerPiezasVendidas(where: Prisma.VentaWhereInput) {
  const detalles = await db.detalleVenta.findMany({
    where: { venta: where }, select: { cantidad: true, piezasPorUnidad: true }
  });
  return detalles.reduce((total, detalle) => total + totalPiezasDetalle(detalle), 0);
}

export function obtenerUltimasVentas(take = 8, skip = 0) {
  return db.venta.findMany({
    where: { estado: { not: "CANCELADA" } },
    include: { cliente: true, detalles: { include: { producto: true } } },
    orderBy: [{ fecha: "desc" }, { id: "desc" }],
    skip,
    take
  });
}
