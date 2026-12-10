import Link from "next/link";
import { crearVenta } from "./actions";
import { CambioPendienteFields } from "./CambioPendienteFields";
import { DarCambioButton } from "./DarCambioButton";
import { EliminarVentaButton } from "./EliminarVentaButton";
import { Pagination } from "@/components/Pagination";
import { FechaEntregaField } from "@/components/FechaEntregaField";
import { db } from "@/lib/db";
import { Home, Package, Save, ShoppingBag } from "@/components/AppIcon";
import { ClienteSearchField } from "@/components/ClienteSearchField";
import { listarClientesActivos } from "@/lib/clientes";
import { formatCantidadVenta, formatTicketId, moneyFormatter, shortDateTimeFormatter } from "@/lib/formatters";
import { piezasPorUnidadProducto } from "@/lib/unidades-producto";
import { listarProductosActivos } from "@/lib/productos";
import { obtenerUltimasVentas } from "@/lib/ventas";
import { SectionIcon } from "@/components/SectionIcon";
import { Receipt, ShoppingBasket } from "@/components/AppIcon";

export const dynamic = "force-dynamic";

const money = moneyFormatter;

export default async function VentasPage({ searchParams }: { searchParams: Promise<{ clienteId?: string | string[]; guardado?: string; productoId?: string | string[]; piezas?: string | string[]; page?: string; fechaEntrega?: string; pedidoId?: string | string[] }> }) {
  const params = await searchParams;
  const defaultClienteId = Number(Array.isArray(params.clienteId) ? params.clienteId[0] : params.clienteId) || undefined;
  const productoIds = (Array.isArray(params.productoId) ? params.productoId : params.productoId ? [params.productoId] : []).map(Number).filter((id) => Number.isInteger(id) && id > 0);
  const cantidades = Array.isArray(params.piezas) ? params.piezas : params.piezas ? [params.piezas] : [];
  const defaultProductoId = productoIds[0] || undefined;
  const defaultPiezas = Math.max(1, Number(cantidades[0]) || 1);
  const defaultProductos = productoIds.map((productoId, index) => ({ productoId, piezas: Math.max(1, Number(cantidades[index]) || 1) }));
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const pageSize = 8;
  const [clientes, productos, ventas, total, eliminadas] = await Promise.all([
    listarClientesActivos(), listarProductosActivos(), obtenerUltimasVentas(pageSize, (page - 1) * pageSize),
    db.venta.count({ where: { estado: { not: "CANCELADA" } } }),
    db.venta.count({ where: { eliminadoEn: { not: null } } })
  ]);
  const productosOptions = productos.map((producto) => ({
    id: producto.id,
    label: `${producto.nombre} - ${money.format(Number(producto.precioVenta))}`,
    precioVenta: Number(producto.precioVenta),
    piezasPorUnidad: piezasPorUnidadProducto(producto.nombre)
  }));

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={Receipt} accent={ShoppingBasket} tone="teal" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Venta rápida</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Nueva venta</h1>
        </div>
        <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
          <Home aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <form action={crearVenta} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <div>
          <p className="ui-label">Datos de la venta</p>
          <h2 className="text-xl font-bold text-[var(--brand)]">¿Qué se vendió?</h2>
        </div>

        <ClienteSearchField clientes={clientes} defaultClienteId={defaultClienteId} />

        <CambioPendienteFields productos={productosOptions} defaultProductoId={defaultProductoId} defaultPiezas={defaultPiezas} defaultProductos={defaultProductos} />
        <FechaEntregaField defaultValue={params.fechaEntrega} pedidoId={params.pedidoId} />

        <button className="ui-button-primary gap-2" type="submit">
          <Save aria-hidden="true" className="size-5" />
          Guardar
        </button>
      </form>

      <section className="grid gap-3" aria-label="Últimas ventas">
        <Link className="ui-button-secondary" href="/ventas/eliminadas">Ventas eliminadas ({eliminadas})</Link>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--brand)]">Últimas ventas</h2>
          <ShoppingBag className="size-6 text-[var(--primary)]" aria-hidden="true" />
        </div>
        {ventas.length === 0 ? (
          <p className="rounded-[1.75rem] bg-white p-4 text-[var(--text-muted)] shadow-sm">Todavía no hay ventas registradas.</p>
        ) : (
          ventas.map((venta) => (
            <article className="rounded-[1.75rem] bg-white p-4 shadow-sm" key={venta.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
                    <Package className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-[var(--text-main)]">{venta.cliente.nombre}</h3>
                    <p className="ui-label">Ticket {formatTicketId(venta.id)} · {shortDateTimeFormatter.format(venta.fecha)}</p>
                    <p className="ui-label">
                      {venta.detalles[0]
                        ? venta.detalles.map((detalle) => `${detalle.producto.nombre} · ${formatCantidadVenta(detalle.cantidad, detalle.piezasPorUnidad)}`).join(", ")
                        : venta.observaciones || "Venta"}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-sm font-bold text-[var(--primary)]">
                  {money.format(Number(venta.total))}
                </p>
              </div>
              <div className="mt-3 flex justify-end">
                <EliminarVentaButton ventaId={venta.id} total={money.format(Number(venta.total))} />
              </div>
              {venta.cambioPendiente && Number(venta.cambioMonto) > 0 ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[1.5rem] bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
                  <span className="min-w-0">Cambio pendiente: {money.format(Number(venta.cambioMonto))}</span>
                  <DarCambioButton ventaId={venta.id} total={money.format(Number(venta.cambioMonto))} />
                </div>
              ) : null}
            </article>
          ))
        )}
        <Pagination basePath="/ventas" page={page} q="" totalPages={Math.max(1, Math.ceil(total / pageSize))} />
      </section>
    </main>
  );
}
