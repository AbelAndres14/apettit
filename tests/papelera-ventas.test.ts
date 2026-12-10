import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("elimina y recupera ventas completas sin alterar pagos, detalles ni saldos", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "appetit-papelera-"));
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${path.join(directory, "test.sqlite").replaceAll("\\", "/")}`;
  let disconnect: (() => Promise<void>) | undefined;
  try {
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      env: process.env, stdio: "pipe"
    });
    const { db } = await import("../lib/db");
    disconnect = () => db.$disconnect();
    const { cambiarVentaEnPapelera } = await import("../lib/papelera-ventas");
    const { obtenerUltimasVentas, obtenerPiezasVendidas, registrarVenta } = await import("../lib/ventas");
    const { obtenerReporteData } = await import("../lib/reportes");
    const { listarClientesConEstado } = await import("../lib/clientes");
    const cliente = await db.cliente.create({ data: { nombre: "Cliente prueba" } });
    const producto = await db.producto.create({ data: { nombre: "Producto prueba", precioVenta: 100, costo: 20 } });

    for (const estado of ["PAGADA", "FIADA", "PARCIAL"] as const) {
      const venta = await db.venta.create({
        data: {
          clienteId: cliente.id, estado, subtotal: 100, total: 100, costoTotal: 20, utilidadTotal: 80,
          cambioPendiente: true, cambioMonto: 10,
          detalles: { create: { productoId: producto.id, cantidad: 1, precioUnitario: 100, costoUnitario: 20, subtotal: 100 } },
          pagos: estado === "FIADA" ? undefined : { create: { monto: estado === "PAGADA" ? 100 : 40, metodo: "EFECTIVO" } }
        }, include: { pagos: true, detalles: true }
      });
      assert.equal(await cambiarVentaEnPapelera(venta.id, false), true);
      assert.equal(await cambiarVentaEnPapelera(venta.id, false), false, "eliminar dos veces no pierde el estado original");
      const deleted = await db.venta.findUniqueOrThrow({ where: { id: venta.id }, include: { pagos: true, detalles: true } });
      assert.equal(deleted.estado, "CANCELADA");
      assert.equal(deleted.estadoAnterior, estado);
      assert.ok(deleted.eliminadoEn);
      assert.deepEqual(deleted.pagos, venta.pagos);
      assert.deepEqual(deleted.detalles, venta.detalles);
      assert.equal((await obtenerUltimasVentas()).length, 0);
      const report = await obtenerReporteData({});
      assert.equal(report.totalVentas, 0);
      assert.equal(report.cobrado, 0);
      assert.equal(report.piezasVendidas, 0);
      assert.equal(report.deudaTotal, 0);
      assert.equal(report.totalCambiosPendientes, 0);
      const [client] = await listarClientesConEstado("");
      assert.equal(client.saldo, 0);
      assert.equal(client.cambioPendiente, 0);
      assert.equal(client._count.ventas, 0);

      assert.equal(await cambiarVentaEnPapelera(venta.id, true), true);
      assert.equal(await cambiarVentaEnPapelera(venta.id, true), false);
      const restored = await db.venta.findUniqueOrThrow({ where: { id: venta.id }, include: { pagos: true, detalles: true } });
      assert.deepEqual(restored, venta, "recupera los mismos datos y relaciones");
      const recoveredReport = await obtenerReporteData({});
      assert.equal(recoveredReport.totalVentas, 100);
      assert.equal(recoveredReport.cobrado, estado === "PAGADA" ? 100 : estado === "PARCIAL" ? 40 : 0);
      assert.equal(recoveredReport.deudaTotal, estado === "PAGADA" ? 0 : estado === "PARCIAL" ? 60 : 100);
      assert.equal(recoveredReport.totalCambiosPendientes, 10);
      assert.equal(await db.auditLog.count({ where: { entidadId: venta.id, accion: "eliminar" } }), 1);
      assert.equal(await db.auditLog.count({ where: { entidadId: venta.id, accion: "restaurar" } }), 1);
      await db.pago.deleteMany({ where: { ventaId: venta.id } });
      await db.detalleVenta.deleteMany({ where: { ventaId: venta.id } });
      await db.venta.delete({ where: { id: venta.id } });
    }
    assert.equal(await cambiarVentaEnPapelera(-1, false), false);
    assert.equal(await cambiarVentaEnPapelera(1.5, true), false);
    assert.equal(await cambiarVentaEnPapelera(999999, true), false);

    const docena = await db.producto.create({ data: { nombre: "Docena de cuernitos", precioVenta: 120, costo: 60 } });
    for (const estado of ["PAGADA", "FIADA"] as const) {
      const venta = await registrarVenta({ clienteId: cliente.id, productoId: docena.id, piezas: 4, estado });
      const detalle = await db.detalleVenta.findFirstOrThrow({ where: { ventaId: venta.id } });
      assert.equal(detalle.cantidad, 4, "se cobran cuatro docenas");
      assert.equal(detalle.piezasPorUnidad, 12);
      assert.equal(Number(detalle.precioUnitario), 120);
      assert.equal(Number(venta.total), 480, "se cobran 4 × el precio de una docena");
      assert.equal(await obtenerPiezasVendidas({ id: venta.id }), 48);
      const pagos = await db.pago.findMany({ where: { ventaId: venta.id } });
      assert.equal(pagos.length, estado === "PAGADA" ? 1 : 0);
      if (pagos.length) assert.equal(Number(pagos[0].monto), 480);
      await cambiarVentaEnPapelera(venta.id, false);
      assert.equal(await obtenerPiezasVendidas({ id: venta.id, estado: { not: "CANCELADA" } }), 0);
      await cambiarVentaEnPapelera(venta.id, true);
      assert.equal(await obtenerPiezasVendidas({ id: venta.id }), 48);
    }
    const ventaPorPieza = await registrarVenta({ clienteId: cliente.id, productoId: producto.id, piezas: 4, estado: "PAGADA" });
    assert.equal(await obtenerPiezasVendidas({ id: ventaPorPieza.id }), 4);
    assert.equal(Number(ventaPorPieza.total), 400);
    const reporteDocenas = await obtenerReporteData({});
    assert.equal(reporteDocenas.piezasVendidas, 100, "48 de contado + 48 a crédito + 4 piezas sueltas");
    assert.equal(reporteDocenas.totalVentas, 1360);
    assert.equal(reporteDocenas.deudaTotal, 480);
    await db.producto.update({ where: { id: docena.id }, data: { nombre: "Cuernitos" } });
    assert.equal((await obtenerReporteData({})).piezasVendidas, 100, "renombrar el producto conserva la unidad de las ventas anteriores");
  } finally {
    await disconnect?.();
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    assert.ok(path.basename(directory).startsWith("appetit-papelera-"));
    rmSync(directory, { recursive: true, force: true });
  }
});
