"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auditMoney, auditTicketId, registrarLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { mediumDateFormatter } from "@/lib/formatters";
import { registrarVenta } from "@/lib/ventas";
import { ventaSchema } from "@/lib/validators/ventas";
import { cambiarVentaEnPapelera } from "@/lib/papelera-ventas";
import { resolverClienteId } from "@/lib/clientes";
import { piezasPorUnidadProducto } from "@/lib/unidades-producto";
import { randomUUID } from "node:crypto";

export async function eliminarVenta(formData: FormData) {
  const ventaId = Number(formData.get("ventaId"));
  const requestedRedirect = String(formData.get("redirectTo") || "");
  const redirectTo = requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//") ? requestedRedirect : "/ventas";
  if (formData.get("confirmacion") !== "CONFIRMAR") redirect(redirectTo);
  const eliminada = await cambiarVentaEnPapelera(ventaId, false);
  revalidatePath("/", "layout");
  const destino = redirectTo.includes("?") ? `${redirectTo}&guardado=venta-eliminada` : `${redirectTo}?guardado=venta-eliminada`;
  redirect(eliminada ? destino : redirectTo);
}

export async function restaurarVenta(formData: FormData) {
  const restaurada = await cambiarVentaEnPapelera(Number(formData.get("ventaId")), true);
  revalidatePath("/", "layout");
  redirect(restaurada ? "/ventas/eliminadas?guardado=venta-restaurada" : "/ventas/eliminadas");
}

export async function crearVenta(formData: FormData) {
  const clienteId = await resolverClienteId(formData);
  const productoIds = formData.getAll("productoId").map(Number);
  const cantidades = formData.getAll("piezas").map(Number);
  if (!productoIds.length || productoIds.length !== cantidades.length) throw new Error("Agrega al menos un producto válido a la venta.");
  const pedidoIds = formData.getAll("pedidoId").map(Number).filter((id) => Number.isInteger(id) && id > 0);
  const venta = ventaSchema.parse({
    clienteId,
    productoId: productoIds[0],
    piezas: cantidades[0],
    fechaEntrega: formData.get("fechaEntrega"),
    pedidoId: formData.get("pedidoId"),
    estado: formData.get("estado"),
    metodoPago: formData.get("metodoPago"),
    cambioPendiente: formData.get("cambioPendiente"),
    montoRecibido: formData.get("montoRecibido")
  });

  if (venta.fechaEntrega) {
    const productos = await db.producto.findMany({ where: { id: { in: [...new Set(productoIds)] }, activo: true } });
    if (productos.length !== new Set(productoIds).size) throw new Error("Uno de los productos ya no está disponible.");
    const productosPorId = new Map(productos.map((producto) => [producto.id, producto]));
    const grupoId = pedidoIds.length ? undefined : productoIds.length > 1 ? randomUUID() : null;
    let idsAgendados: number[];

    if (pedidoIds.length) {
      if (pedidoIds.length !== productoIds.length) throw new Error("Los datos del pedido no coinciden. Vuelve a abrirlo desde la agenda.");
      const pedidos = await db.pedido.findMany({ where: { id: { in: pedidoIds }, clienteId: venta.clienteId, estado: "PENDIENTE", ventaId: null } });
      if (pedidos.length !== pedidoIds.length) throw new Error("El pedido ya fue registrado o sus datos cambiaron. Vuelve a abrirlo desde la agenda.");
      await db.pedido.updateMany({ where: { id: { in: pedidoIds }, clienteId: venta.clienteId, estado: "PENDIENTE", ventaId: null }, data: { fechaEntrega: venta.fechaEntrega } });
      idsAgendados = pedidoIds;
    } else {
      const pedidos = await db.$transaction(async (tx) => Promise.all(productoIds.map((productoId, index) => {
        const producto = productosPorId.get(productoId);
        if (!producto || !Number.isInteger(cantidades[index]) || cantidades[index] <= 0) throw new Error("Los productos y cantidades de la venta no son válidos.");
        return tx.pedido.create({ data: {
          clienteId: venta.clienteId,
          productoId,
          piezas: cantidades[index],
          piezasPorUnidad: piezasPorUnidadProducto(producto.nombre),
          fechaEntrega: venta.fechaEntrega!,
          grupoId
        } });
      })));
      idsAgendados = pedidos.map((pedido) => pedido.id);
    }

    const cliente = await db.cliente.findUnique({ where: { id: venta.clienteId }, select: { nombre: true } });
    const detalleProductos = productoIds.map((id, index) => `${productosPorId.get(id)?.nombre || id} x ${cantidades[index]}`).join(", ");
    await registrarLog({
      accion: "crear",
      entidad: "Pedido",
      entidadId: idsAgendados[0],
      detalle: `Cliente: ${cliente?.nombre || venta.clienteId} | Venta agendada (${idsAgendados.length} producto${idsAgendados.length === 1 ? "" : "s"}): ${detalleProductos} | Entrega: ${mediumDateFormatter.format(venta.fechaEntrega)}`
    });
    revalidatePath("/pedidos");
    revalidatePath("/", "layout");
    redirect("/pedidos?guardado=pedido");
  }

  if (venta.estado === "FIADA") redirect("/pedidos");

  const [cliente, productos] = await Promise.all([
    db.cliente.findUnique({ where: { id: venta.clienteId }, select: { nombre: true } }),
    db.producto.findMany({ where: { id: { in: productoIds } }, select: { id: true, nombre: true } })
  ]);
  const creada = await registrarVenta({ ...venta, lineas: productoIds.map((id, index) => ({ productoId: id, piezas: cantidades[index], pedidoId: pedidoIds[index] })), pedidoIds });
  const detalleProductos = productoIds.map((id, index) => `${productos.find((producto) => producto.id === id)?.nombre || id} x ${cantidades[index]}`).join(", ");
  await registrarLog({
    accion: "crear",
    entidad: "Venta",
    entidadId: creada.id,
    detalle: `Cliente: ${cliente?.nombre || venta.clienteId} | Ticket ID ${auditTicketId(creada.id)} | Productos: ${detalleProductos} | Total: ${auditMoney.format(Number(creada.total))} | Pago: ${venta.metodoPago}${creada.cambioPendiente ? ` | Cambio pendiente: ${auditMoney.format(Number(creada.cambioMonto))}` : ""}`
  });
  revalidatePath("/", "layout");
  revalidatePath("/ventas");
  revalidatePath("/fiados");
  redirect("/ventas?guardado=venta");
}

export async function darCambio(formData: FormData) {
  const ventaId = Number(formData.get("ventaId"));
  if (!Number.isInteger(ventaId) || ventaId <= 0) redirect("/ventas");

  const venta = await db.venta.update({
    where: { id: ventaId, estado: { not: "CANCELADA" } },
    data: { cambioPendiente: false, cambioMonto: 0 },
    include: { cliente: true }
  });
  await registrarLog({ accion: "actualizar", entidad: "Venta", entidadId: ventaId, detalle: `Cliente: ${venta.cliente.nombre} | Ticket ID ${auditTicketId(venta.id)} | Cambio entregado` });

  revalidatePath("/ventas");
  redirect("/ventas?guardado=cambio");
}
