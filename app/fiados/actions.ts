"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auditMoney, auditTicketId, registrarLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { cambiarVentaEnPapelera } from "@/lib/papelera-ventas";
import { saldoVenta } from "@/lib/saldos";
import { registrarVenta } from "@/lib/ventas";
import { fiadoSchema, pagoFiadoSchema } from "@/lib/validators/fiados";
import { resolverClienteId } from "@/lib/clientes";

export async function registrarFiado(formData: FormData) {
  const clienteId = await resolverClienteId(formData);
  const fiado = fiadoSchema.parse({
    clienteId,
    productoId: formData.get("productoId"),
    piezas: formData.get("piezas"),
    abonoInicial: formData.get("abonoInicial"),
    metodoPago: formData.get("metodoPago"),
    fechaEntrega: formData.get("fechaEntrega"),
    pedidoId: formData.get("pedidoId"),
    fecha: formData.get("fecha")
  });

  const [cliente, producto] = await Promise.all([
    db.cliente.findUnique({ where: { id: fiado.clienteId }, select: { nombre: true } }),
    db.producto.findUnique({ where: { id: fiado.productoId }, select: { nombre: true } })
  ]);
  // combinamos la fecha del input (sin hora) con la hora actual para que no aparezca 12:00 a.m.
  const fechaConHora = new Date(fiado.fecha);
  fechaConHora.setHours(new Date().getHours(), new Date().getMinutes(), new Date().getSeconds(), new Date().getMilliseconds());
  const creada = await registrarVenta({ ...fiado, fecha: fechaConHora, estado: "FIADA" });
  await registrarLog({
    accion: "crear",
    entidad: "Crédito",
    entidadId: creada.id,
    detalle: `Cliente: ${cliente?.nombre || fiado.clienteId} | Ticket ID ${auditTicketId(creada.id)} | Producto: ${producto?.nombre || fiado.productoId} x ${fiado.piezas} | Total: ${auditMoney.format(Number(creada.total))} | Abono inicial: ${auditMoney.format(fiado.abonoInicial)} | Método: ${fiado.metodoPago} | Saldo: ${auditMoney.format(Number(creada.total) - fiado.abonoInicial)}`
  });

  revalidatePath("/", "layout");
  revalidatePath("/fiados");
  if (creada.estado === "PAGADA") redirect("/ventas?guardado=credito-pagado");
  redirect("/fiados?guardado=credito");
}

export async function registrarPagoFiado(formData: FormData) {
  const pago = pagoFiadoSchema.parse({
    ventaId: formData.get("ventaId"),
    monto: formData.get("monto"),
    metodo: formData.get("metodo"),
    cambioPendiente: formData.get("cambioPendiente"),
    montoRecibido: formData.get("montoRecibido")
  });

  const venta = await db.venta.findUniqueOrThrow({
    where: { id: pago.ventaId, estado: { in: ["FIADA", "PARCIAL"] } },
    include: { cliente: true, detalles: { include: { producto: true } }, pagos: true }
  });
  const pendiente = saldoVenta(venta);
  const monto = Math.min(pago.monto, pendiente);
  const cambioMonto = pago.metodo === "EFECTIVO" && pago.cambioPendiente ? Math.max(0, pago.montoRecibido - monto) : 0;

  const [pagoCreado] = await db.$transaction([
    db.pago.create({ data: { ventaId: venta.id, monto, metodo: pago.metodo, fecha: new Date() } }),
    db.venta.update({
      where: { id: venta.id, estado: { in: ["FIADA", "PARCIAL"] } },
      data: { estado: pendiente - monto <= 0 ? "PAGADA" : "PARCIAL", cambioPendiente: cambioMonto > 0 || venta.cambioPendiente, cambioMonto: { increment: cambioMonto } }
    })
  ]);
  await registrarLog({
    accion: "crear",
    entidad: "Pago",
    entidadId: pagoCreado.id,
    detalle: `Cliente: ${venta.cliente.nombre} | Ref. pago ID ${auditTicketId(pagoCreado.id)} | Ticket ID ${auditTicketId(venta.id)} | Producto: ${venta.detalles[0]?.producto.nombre || "Venta"} | Pago: ${auditMoney.format(monto)} | Método: ${pago.metodo} | Pendiente antes: ${auditMoney.format(pendiente)} | Pendiente después: ${auditMoney.format(Math.max(0, pendiente - monto))}${cambioMonto > 0 ? ` | Cambio pendiente: ${auditMoney.format(cambioMonto)}` : ""}`
  });

  revalidatePath("/");
  revalidatePath("/fiados");
  revalidatePath("/pedidos/entregados");
  revalidatePath(`/clientes/${venta.clienteId}/estado`);
  redirect(formData.get("volver") === "entregados" ? "/pedidos/entregados?guardado=pago" : `/clientes/${venta.clienteId}/estado?guardado=pago`);
}

export async function liquidarDeudaCliente(formData: FormData) {
  const clienteId = Number(formData.get("clienteId"));
  const metodo = formData.get("metodo");

  if (!Number.isInteger(clienteId) || clienteId <= 0 || (metodo !== "EFECTIVO" && metodo !== "TRANSFERENCIA")) {
    redirect("/fiados");
  }

  const ventas = await db.venta.findMany({
    where: { clienteId, estado: { in: ["FIADA", "PARCIAL"] } },
    include: { cliente: true, pagos: true }
  });
  let totalLiquidado = 0;
  const operaciones = ventas.flatMap((venta) => {
    const pendiente = saldoVenta(venta);
    if (pendiente <= 0) return [];
    totalLiquidado += pendiente;
    return [
      db.pago.create({ data: { ventaId: venta.id, monto: pendiente, metodo, fecha: new Date() } }),
      db.venta.update({ where: { id: venta.id, estado: { in: ["FIADA", "PARCIAL"] } }, data: { estado: "PAGADA" } })
    ];
  });

  if (operaciones.length > 0) {
    await db.$transaction(operaciones);
    await registrarLog({
      accion: "liquidar",
      entidad: "Cliente",
      entidadId: clienteId,
      detalle: `Cliente: ${ventas[0]?.cliente.nombre || clienteId} | Créditos liquidados: ${operaciones.length / 2} | Total pagado: ${auditMoney.format(totalLiquidado)} | Método: ${metodo}`
    });
  }

  revalidatePath("/");
  revalidatePath("/fiados");
  revalidatePath("/clientes");
  redirect("/fiados?guardado=liquidado");
}

export async function eliminarFiado(formData: FormData) {
  const ventaId = Number(formData.get("ventaId"));
  const confirmacion = formData.get("confirmacion");

  if (!Number.isInteger(ventaId) || ventaId <= 0 || confirmacion !== "CONFIRMAR") {
    return { ok: false };
  }

  // Los créditos usan la misma papelera que las ventas: desaparecen de
  // pendientes, conservan sus pagos y pueden recuperarse desde el historial.
  const eliminada = await cambiarVentaEnPapelera(ventaId, false);
  if (!eliminada) return { ok: false };

  revalidatePath("/");
  revalidatePath("/fiados");
  revalidatePath("/clientes");
  revalidatePath("/reportes");
  revalidatePath("/ventas");
  revalidatePath("/ventas/eliminadas");
  return { ok: true };
}
