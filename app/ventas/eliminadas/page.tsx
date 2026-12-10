import Link from "next/link";
import { restaurarVenta } from "../actions";
import { ArrowLeft, Trash2 } from "@/components/AppIcon";
import { Pagination } from "@/components/Pagination";
import { db } from "@/lib/db";
import { formatCantidadVenta, formatTicketId, moneyFormatter, shortDateTimeFormatter } from "@/lib/formatters";
import { ArchiveX } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";

export const dynamic = "force-dynamic";

export default async function VentasEliminadasPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const pageSize = 8;
  const where = { eliminadoEn: { not: null } };
  const [ventas, total] = await Promise.all([
    db.venta.findMany({
      where, include: { cliente: true, detalles: { include: { producto: true } } },
      orderBy: [{ eliminadoEn: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize
    }),
    db.venta.count({ where })
  ]);

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={ArchiveX} accent={Trash2} tone="rose" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Historial</p>
          <h1 className="text-3xl font-bold text-[var(--brand)]">Ventas eliminadas</h1>
        </div>
        <Link className="ui-icon-button" href="/ventas" aria-label="Volver a nueva venta" title="Volver"><ArrowLeft aria-hidden="true" className="size-5" /></Link>
      </header>
      <p className="text-sm text-[var(--text-muted)]">Estas ventas no cuentan en los saldos ni reportes. Al recuperarlas se conservan sus productos, pagos, fecha y cambios pendientes.</p>
      <section className="grid gap-3" aria-label="Historial de ventas eliminadas">
        {ventas.length === 0 ? <p className="rounded-[1.75rem] bg-white p-4 shadow-sm">No hay ventas eliminadas.</p> : ventas.map((venta) => (
          <article className="grid gap-3 rounded-[1.75rem] bg-white p-4 shadow-sm" key={venta.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-bold text-[var(--text-main)]">{venta.cliente.nombre}</h2>
                <p className="ui-label">Ticket {formatTicketId(venta.id)} · Venta: {shortDateTimeFormatter.format(venta.fecha)}</p>
                <p className="ui-label">Eliminada: {shortDateTimeFormatter.format(venta.eliminadoEn!)}</p>
              </div>
              <p className="shrink-0 font-bold text-[var(--primary)]">{moneyFormatter.format(Number(venta.total))}</p>
            </div>
            <p className="text-sm text-[var(--text-muted)]">{venta.detalles.map((detalle) => `${detalle.producto.nombre} · ${formatCantidadVenta(detalle.cantidad, detalle.piezasPorUnidad)}`).join(", ") || venta.observaciones || "Venta"}</p>
            <form action={restaurarVenta}>
              <input name="ventaId" type="hidden" value={venta.id} />
              <button className="ui-button-secondary w-full" type="submit">Recuperar venta</button>
            </form>
          </article>
        ))}
        <Pagination basePath="/ventas/eliminadas" page={page} q="" totalPages={Math.max(1, Math.ceil(total / pageSize))} />
      </section>
    </main>
  );
}
