import { EstadoPedido, MetodoPago, Prisma } from "@prisma/client";
import { db } from "./db";
import { mediumDateFormatter } from "./formatters";

const pedidoInclude = {
  cliente: true,
  producto: true,
  venta: { include: { pagos: true } }
} as const;

type PedidoConRelaciones = Prisma.PedidoGetPayload<{ include: typeof pedidoInclude }>;

export type PedidoAgrupado = Omit<PedidoConRelaciones, "producto" | "piezas" | "piezasPorUnidad"> & {
  producto: PedidoConRelaciones["producto"];
  piezas: number;
  piezasPorUnidad: number;
  productos: Array<{ id: number; productoId: number; nombre: string; piezas: number; piezasPorUnidad: number }>;
  ids: number[];
};

/** Convierte las líneas de un pedido con varios productos en una sola entrega. */
export function agruparPedidos(pedidos: PedidoConRelaciones[]): PedidoAgrupado[] {
  const grupos = new Map<string, PedidoAgrupado>();
  for (const pedido of pedidos) {
    // Las agendas creadas antes de agregar grupoId se reconocen por su misma
    // fecha de alta, cliente, entrega y notas para no partirlas en varias entregas.
    const clave = pedido.grupoId || `legacy-${pedido.clienteId}-${pedido.fechaEntrega.toISOString()}-${pedido.fechaPedido.toISOString()}-${pedido.notas || ""}`;
    const producto = {
      id: pedido.id,
      productoId: pedido.productoId,
      nombre: pedido.producto.nombre,
      piezas: pedido.piezas,
      piezasPorUnidad: pedido.piezasPorUnidad
    };
    const existente = grupos.get(clave);
    if (existente) {
      existente.productos.push(producto);
      existente.ids.push(pedido.id);
      if (!existente.venta && pedido.venta) {
        existente.venta = pedido.venta;
        existente.ventaId = pedido.ventaId;
      }
      continue;
    }
    grupos.set(clave, {
      ...pedido,
      productos: [producto],
      ids: [pedido.id]
    });
  }
  return [...grupos.values()];
}

async function obtenerPedidosAgrupados(where: Prisma.PedidoWhereInput, orderBy: Prisma.PedidoOrderByWithRelationInput[], page: number, pageSize: number) {
  const pedidos = await db.pedido.findMany({ where, include: pedidoInclude, orderBy });
  const grupos = agruparPedidos(pedidos);
  return [grupos.slice((page - 1) * pageSize, page * pageSize), grupos.length] as const;
}

export function obtenerPedidosPage(q: string, page: number, pageSize: number) {
  const where: Prisma.PedidoWhereInput = {
    estado: EstadoPedido.PENDIENTE,
    AND: [{ OR: [{ ventaId: null }, { venta: { estado: { not: "CANCELADA" } } }] }],
    ...(q ? { OR: [{ cliente: { nombre: { contains: q } } }, { producto: { nombre: { contains: q } } }, { notas: { contains: q } }] } : {})
  };
  return obtenerPedidosAgrupados(where, [{ fechaEntrega: "asc" }, { fechaPedido: "asc" }], page, pageSize);
}

export function obtenerPedidosEntregadosPage(q: string, page: number, pageSize: number) {
  const where: Prisma.PedidoWhereInput = {
    estado: EstadoPedido.ENTREGADO,
    ...(q ? { OR: [{ cliente: { nombre: { contains: q } } }, { producto: { nombre: { contains: q } } }, { notas: { contains: q } }] } : {})
  };
  return obtenerPedidosAgrupados(where, [{ entregadoEn: "desc" }, { fechaEntrega: "desc" }], page, pageSize);
}

export function obtenerPedidosEntregadosEliminadosPage(q: string, page: number, pageSize: number) {
  const where: Prisma.PedidoWhereInput = {
    estado: EstadoPedido.CANCELADO,
    entregadoEn: { not: null },
    ...(q ? { OR: [{ cliente: { nombre: { contains: q } } }, { producto: { nombre: { contains: q } } }, { notas: { contains: q } }] } : {})
  };
  return obtenerPedidosAgrupados(where, [{ entregadoEn: "desc" }, { id: "desc" }], page, pageSize);
}

async function idsDelGrupo(tx: Prisma.TransactionClient, pedido: { id: number; grupoId: string | null }, estado: EstadoPedido) {
  if (!pedido.grupoId) return [pedido.id];
  const grupo = await tx.pedido.findMany({ where: { grupoId: pedido.grupoId, estado }, select: { id: true } });
  return grupo.map((item) => item.id);
}

export async function eliminarPedidoEntregado(pedidoId: number) {
  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0) return false;
  return db.$transaction(async (tx) => {
    const pedido = await tx.pedido.findFirst({ where: { id: pedidoId, estado: EstadoPedido.ENTREGADO, entregadoEn: { not: null } }, include: { cliente: true, producto: true } });
    if (!pedido) return false;
    const ids = await idsDelGrupo(tx, pedido, EstadoPedido.ENTREGADO);
    await tx.pedido.updateMany({ where: { id: { in: ids }, estado: EstadoPedido.ENTREGADO }, data: { estado: EstadoPedido.CANCELADO } });
    await tx.auditLog.create({ data: {
      accion: "eliminar", entidad: "Pedido", entidadId: pedidoId, usuario: "admin",
      detalle: `Cliente: ${pedido.cliente.nombre} | Pedido de ${ids.length} producto${ids.length === 1 ? "" : "s"} enviado al historial`
    } });
    return true;
  });
}

export async function restaurarPedidoEntregado(pedidoId: number) {
  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0) return false;
  return db.$transaction(async (tx) => {
    const pedido = await tx.pedido.findFirst({ where: { id: pedidoId, estado: EstadoPedido.CANCELADO, entregadoEn: { not: null } }, include: { cliente: true, producto: true } });
    if (!pedido) return false;
    const ids = await idsDelGrupo(tx, pedido, EstadoPedido.CANCELADO);
    await tx.pedido.updateMany({ where: { id: { in: ids }, estado: EstadoPedido.CANCELADO }, data: { estado: EstadoPedido.ENTREGADO } });
    await tx.auditLog.create({ data: {
      accion: "restaurar", entidad: "Pedido", entidadId: pedidoId, usuario: "admin",
      detalle: `Cliente: ${pedido.cliente.nombre} | Pedido de ${ids.length} producto${ids.length === 1 ? "" : "s"} restaurado`
    } });
    return true;
  });
}

export async function marcarPedidoEntregado(pedidoId: number, metodoPago?: MetodoPago) {
  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0) return false;
  return db.$transaction(async (tx) => {
    const pedido = await tx.pedido.findFirst({ where: { id: pedidoId, estado: EstadoPedido.PENDIENTE, OR: [{ ventaId: null }, { venta: { estado: { not: "CANCELADA" } } }] }, include: { cliente: true, producto: true } });
    if (!pedido) return false;
    const ids = await idsDelGrupo(tx, pedido, EstadoPedido.PENDIENTE);
    const lineas = await tx.pedido.findMany({ where: { id: { in: ids }, estado: EstadoPedido.PENDIENTE }, include: { producto: true } });
    if (lineas.length !== ids.length) return false;
    const ventaIds = [...new Set(lineas.flatMap((linea) => linea.ventaId ? [linea.ventaId] : []))];
    const ventas = ventaIds.length ? await tx.venta.findMany({ where: { id: { in: ventaIds } }, include: { pagos: true } }) : [];
    const metodoFinal = metodoPago ?? MetodoPago.EFECTIVO;
    let sePago = false;
    let ticketId = ventaIds[0] ?? null;
    if (ventas.length === 0) {
      const total = Math.round(lineas.reduce((sum, linea) => sum + Number(linea.producto.precioVenta) * linea.piezas, 0) * 100) / 100;
      const costoTotal = Math.round(lineas.reduce((sum, linea) => sum + Number(linea.producto.costo) * linea.piezas, 0) * 100) / 100;
      const venta = await tx.venta.create({
        data: {
          clienteId: pedido.clienteId,
          fecha: new Date(),
          estado: "PAGADA",
          subtotal: total,
          total,
          costoTotal,
          utilidadTotal: total - costoTotal,
          observaciones: `Venta por agenda: ${lineas.map((linea) => linea.producto.nombre).join(", ")}`,
          detalles: {
            create: lineas.map((linea) => ({
              productoId: linea.productoId,
              cantidad: linea.piezas,
              piezasPorUnidad: linea.piezasPorUnidad,
              precioUnitario: Number(linea.producto.precioVenta),
              costoUnitario: Number(linea.producto.costo),
              subtotal: Math.round(Number(linea.producto.precioVenta) * linea.piezas * 100) / 100
            }))
          },
          pagos: { create: { monto: total, metodo: metodoFinal, fecha: new Date() } }
        }
      });
      ticketId = venta.id;
      sePago = true;
      await tx.pedido.updateMany({ where: { id: { in: ids }, estado: EstadoPedido.PENDIENTE }, data: { ventaId: venta.id } });
    } else {
      for (const venta of ventas) {
        const pagado = venta.pagos.reduce((sum, pago) => sum + Number(pago.monto), 0);
        const saldo = Math.max(0, Number(venta.total) - pagado);
        if (saldo > 0) {
          await tx.pago.create({ data: { ventaId: venta.id, monto: saldo, metodo: metodoFinal, fecha: new Date() } });
          await tx.venta.update({ where: { id: venta.id }, data: { estado: "PAGADA" } });
          sePago = true;
        }
      }
    }
    await tx.pedido.updateMany({ where: { id: { in: ids }, estado: EstadoPedido.PENDIENTE }, data: { estado: EstadoPedido.ENTREGADO, entregadoEn: new Date() } });
    await tx.auditLog.create({ data: {
      accion: "entregar", entidad: "Pedido", entidadId: pedidoId, usuario: "admin",
      detalle: `Cliente: ${pedido.cliente.nombre} | Pedido de ${ids.length} producto${ids.length === 1 ? "" : "s"} entregado${sePago ? ` y pagado: ${metodoFinal}` : ""}${ticketId ? ` | Ticket ID ${ticketId}` : ""}`
    } });
    return true;
  });
}

export async function actualizarFechaEntrega(pedidoId: number, fechaEntrega: Date) {
  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0 || Number.isNaN(fechaEntrega.getTime())) return false;
  return db.$transaction(async (tx) => {
    const pedido = await tx.pedido.findFirst({ where: { id: pedidoId, estado: "PENDIENTE", OR: [{ ventaId: null }, { venta: { estado: { not: "CANCELADA" } } }] } });
    if (!pedido) return false;
    const ids = await idsDelGrupo(tx, pedido, EstadoPedido.PENDIENTE);
    await tx.pedido.updateMany({ where: { id: { in: ids }, estado: "PENDIENTE" }, data: { fechaEntrega } });
    await tx.auditLog.create({ data: {
      accion: "reprogramar", entidad: "Pedido", entidadId: pedidoId,
      detalle: `Fecha de entrega: ${mediumDateFormatter.format(pedido.fechaEntrega)} → ${mediumDateFormatter.format(fechaEntrega)}`
    } });
    return true;
  });
}
