import { db } from "./db";
import { auditMoney, auditTicketId } from "./audit";

export async function cambiarVentaEnPapelera(ventaId: number, restaurar: boolean) {
  if (!Number.isSafeInteger(ventaId) || ventaId <= 0) return false;

  return db.$transaction(async (tx) => {
    const venta = await tx.venta.findUnique({ where: { id: ventaId }, include: { cliente: true } });
    if (!venta) return false;
    if (restaurar) {
      if (!venta.eliminadoEn || !venta.estadoAnterior || venta.estadoAnterior === "CANCELADA") return false;
    } else if (venta.eliminadoEn || venta.estado === "CANCELADA") {
      return false;
    }

    await tx.venta.update({
      where: { id: ventaId },
      data: restaurar
        ? { estado: venta.estadoAnterior!, eliminadoEn: null, estadoAnterior: null }
        : { estado: "CANCELADA", estadoAnterior: venta.estado, eliminadoEn: new Date() }
    });
    await tx.auditLog.create({
      data: {
        accion: restaurar ? "restaurar" : "eliminar",
        entidad: "Venta",
        entidadId: ventaId,
        usuario: "admin",
        detalle: `Cliente: ${venta.cliente.nombre} | Ticket ID ${auditTicketId(ventaId)} | Total: ${auditMoney.format(Number(venta.total))} | ${restaurar ? "Venta recuperada" : "Venta enviada al historial de eliminadas"}`
      }
    });
    return true;
  });
}
