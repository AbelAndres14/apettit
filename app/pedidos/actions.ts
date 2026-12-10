"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { registrarLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { mediumDateFormatter } from "@/lib/formatters";
import { pedidoSchema } from "@/lib/validators/pedidos";
import { actualizarFechaEntrega, eliminarPedidoEntregado, marcarPedidoEntregado, restaurarPedidoEntregado } from "@/lib/pedidos";
import { fechaEntregaSchema } from "@/lib/validators/entregas";
import { piezasPorUnidadProducto } from "@/lib/unidades-producto";
import { resolverClienteId } from "@/lib/clientes";
import { randomUUID } from "node:crypto";

const fecha = mediumDateFormatter;

export async function crearPedido(formData: FormData) {
  const clienteId = await resolverClienteId(formData);
  const productoIds = formData.getAll("productoId").map(Number);
  const cantidades = formData.getAll("piezas").map(Number);
  if (productoIds.length === 0 || productoIds.length !== cantidades.length) throw new Error("Agrega al menos un producto al pedido.");
  const fechaEntrega = formData.get("fechaEntrega");
  const notas = formData.get("notas");
  const lineas = productoIds.map((productoId, index) => pedidoSchema.parse({ clienteId, productoId, piezas: cantidades[index], fechaEntrega, notas }));
  const grupoId = lineas.length > 1 ? randomUUID() : null;
  const creados = await db.$transaction(async (tx) => {
    const pedidosCreados = [];
    for (const linea of lineas) {
      const producto = await tx.producto.findUniqueOrThrow({ where: { id: linea.productoId } });
      pedidosCreados.push(await tx.pedido.create({ data: { ...linea, grupoId, piezasPorUnidad: piezasPorUnidadProducto(producto.nombre) }, include: { cliente: true, producto: true } }));
    }
    return pedidosCreados;
  });
  for (const creado of creados) await registrarLog({
    accion: "crear",
    entidad: "Pedido",
    entidadId: creado.id,
    detalle: `Cliente: ${creado.cliente.nombre} | Producto: ${creado.producto.nombre} x ${creado.piezas} | Entrega: ${fecha.format(creado.fechaEntrega)}`
  });

  revalidatePath("/", "layout");
  redirect("/pedidos?guardado=pedido");
}

export async function cancelarPedido(formData: FormData) {
  const pedidoId = Number(formData.get("pedidoId"));
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) redirect("/pedidos");

  const pedido = await db.$transaction(async (tx) => {
    const actual = await tx.pedido.findFirst({ where: { id: pedidoId, estado: "PENDIENTE" }, include: { cliente: true, producto: true } });
    if (!actual) return null;
    const ids = actual.grupoId
      ? (await tx.pedido.findMany({ where: { grupoId: actual.grupoId, estado: "PENDIENTE" }, select: { id: true } })).map((item) => item.id)
      : [actual.id];
    await tx.pedido.updateMany({ where: { id: { in: ids }, estado: "PENDIENTE" }, data: { estado: "CANCELADO" } });
    return actual;
  });
  if (!pedido) redirect("/pedidos");
  await registrarLog({ accion: "cancelar", entidad: "Pedido", entidadId: pedidoId, detalle: `Cliente: ${pedido.cliente.nombre} | Producto: ${pedido.producto.nombre} x ${pedido.piezas} | Entrega: ${fecha.format(pedido.fechaEntrega)}` });

  revalidatePath("/", "layout");
  redirect("/pedidos?guardado=pedido-cancelado");
}

export async function entregarPedido(formData: FormData) {
  if (formData.get("confirmacion") !== "CONFIRMAR") redirect("/pedidos");
  const metodoPago = formData.get("metodoPago");
  const metodo = metodoPago === "TRANSFERENCIA" || metodoPago === "TARJETA" || metodoPago === "OTRO" ? metodoPago : "EFECTIVO";
  const entregado = await marcarPedidoEntregado(Number(formData.get("pedidoId")), metodo);
  revalidatePath("/", "layout");
  revalidatePath("/pedidos/entregados");
  const destino = formData.get("volver") === "inicio" ? "/" : "/pedidos";
  redirect(entregado ? `${destino}?guardado=pedido-entregado` : destino);
}

export async function editarFechaEntrega(pedidoId: number, formData: FormData) {
  const fechaEntrega = fechaEntregaSchema.parse(formData.get("fechaEntrega"));
  const actualizado = await actualizarFechaEntrega(pedidoId, fechaEntrega);
  revalidatePath("/", "layout");
  const destino = formData.get("volver") === "inicio" ? "/" : "/pedidos";
  redirect(actualizado ? `${destino}?guardado=entrega-modificada` : destino);
}

export async function eliminarPedidoEntregadoAction(formData: FormData) {
  if (formData.get("confirmacion") !== "CONFIRMAR") redirect("/pedidos/entregados");
  const eliminado = await eliminarPedidoEntregado(Number(formData.get("pedidoId")));
  revalidatePath("/", "layout");
  redirect(eliminado ? "/pedidos/entregados?guardado=pedido-eliminado" : "/pedidos/entregados");
}

export async function restaurarPedidoEntregadoAction(formData: FormData) {
  const restaurado = await restaurarPedidoEntregado(Number(formData.get("pedidoId")));
  revalidatePath("/", "layout");
  redirect(restaurado ? "/pedidos/entregados/eliminados?guardado=pedido-restaurado" : "/pedidos/entregados/eliminados");
}
