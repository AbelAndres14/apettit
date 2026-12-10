import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("programa entregas de ventas y créditos, vincula pedidos y conserva sus cobros al entregar", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "appetit-entregas-"));
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${path.join(directory, "test.sqlite").replaceAll("\\", "/")}`;
  let disconnect: (() => Promise<void>) | undefined;
  try {
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: process.env, stdio: "pipe" });
    const { db } = await import("../lib/db");
    disconnect = () => db.$disconnect();
    const { registrarVenta } = await import("../lib/ventas");
    const { obtenerPedidosPage, marcarPedidoEntregado } = await import("../lib/pedidos");
    const { cambiarVentaEnPapelera } = await import("../lib/papelera-ventas");
    const { fechaEntregaSchema, fechaEntregaOpcionalSchema } = await import("../lib/validators/entregas");
    assert.equal(fechaEntregaOpcionalSchema.parse(""), undefined);
    assert.equal(fechaEntregaSchema.safeParse("2026-02-30").success, false);
    assert.equal(fechaEntregaSchema.safeParse("invalida").success, false);
    assert.equal(fechaEntregaSchema.safeParse("").success, false);
    const cliente = await db.cliente.create({ data: { nombre: "Cliente entregas" } });
    const producto = await db.producto.create({ data: { nombre: "Docena de cuernitos", precioVenta: 120, costo: 60 } });
    const base = { clienteId: cliente.id, productoId: producto.id, piezas: 4 };
    const fecha = fechaEntregaSchema.parse("2026-12-05");
    const contado = await registrarVenta({ ...base, estado: "PAGADA", fechaEntrega: fecha });
    const credito = await registrarVenta({ ...base, estado: "FIADA", fechaEntrega: fechaEntregaSchema.parse("2026-12-04") });
    await registrarVenta({ ...base, estado: "PAGADA" });
    let [pendientes, total] = await obtenerPedidosPage("", 1, 10);
    assert.equal(total, 2, "sin fecha de entrega no crea un pedido pendiente");
    assert.deepEqual(pendientes.map(pedido => pedido.ventaId), [credito.id, contado.id]);
    assert.equal(pendientes[0].piezas * pendientes[0].piezasPorUnidad, 48);

    await cambiarVentaEnPapelera(credito.id, false);
    assert.equal((await obtenerPedidosPage("", 1, 10))[1], 1);
    await cambiarVentaEnPapelera(credito.id, true);
    assert.equal((await obtenerPedidosPage("", 1, 10))[1], 2);

    const pedidoCredito = pendientes[0];
    const deudaAntes = await db.venta.findUniqueOrThrow({ where: { id: credito.id }, include: { pagos: true } });
    assert.equal(await marcarPedidoEntregado(pedidoCredito.id), true);
    assert.equal(await marcarPedidoEntregado(pedidoCredito.id), false);
    const entregado = await db.pedido.findUniqueOrThrow({ where: { id: pedidoCredito.id } });
    assert.equal(entregado.estado, "ENTREGADO");
    assert.ok(entregado.entregadoEn);
    assert.deepEqual(await db.venta.findUniqueOrThrow({ where: { id: credito.id }, include: { pagos: true } }), deudaAntes);
    assert.equal((await obtenerPedidosPage("", 1, 10))[1], 1);

    const pedido = await db.pedido.create({ data: { ...base, piezasPorUnidad: 12, fechaEntrega: fecha } });
    const vinculada = await registrarVenta({ ...base, estado: "PAGADA", pedidoId: pedido.id, fechaEntrega: fecha });
    assert.equal((await db.pedido.findUniqueOrThrow({ where: { id: pedido.id } })).ventaId, vinculada.id);
    const ventasAntes = await db.venta.count();
    await assert.rejects(registrarVenta({ ...base, estado: "PAGADA", pedidoId: pedido.id, fechaEntrega: fecha }));
    assert.equal(await db.venta.count(), ventasAntes, "no registra dos veces el mismo pedido");
    [pendientes, total] = await obtenerPedidosPage("", 1, 10);
    assert.equal(total, 2);
    assert.equal(pendientes.filter(item => item.id === pedido.id).length, 1);
    const pagosAntes = await db.pago.findMany({ where: { ventaId: vinculada.id } });
    await marcarPedidoEntregado(pedido.id);
    assert.deepEqual(await db.pago.findMany({ where: { ventaId: vinculada.id } }), pagosAntes);
    assert.equal(await marcarPedidoEntregado(-1), false);
    const cancelado = await db.pedido.create({ data: { ...base, fechaEntrega: fecha, estado: "CANCELADO" } });
    assert.equal(await marcarPedidoEntregado(cancelado.id), false);
  } finally {
    await disconnect?.();
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    assert.ok(path.basename(directory).startsWith("appetit-entregas-"));
    rmSync(directory, { recursive: true, force: true });
  }
});
