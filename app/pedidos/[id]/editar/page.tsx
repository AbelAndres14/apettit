import Link from "next/link";
import { notFound } from "next/navigation";
import { editarFechaEntrega } from "../../actions";
import { ArrowLeft, CalendarDays, Save } from "@/components/AppIcon";
import { CalendarClock, Pencil } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { db } from "@/lib/db";
import { formatCantidadVenta } from "@/lib/formatters";
import { dateInputValue } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function EditarEntregaPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ volver?: string }>;
}) {
  const { id } = await params;
  const { volver } = await searchParams;
  const pedidoId = Number(id);
  const pedido = Number.isSafeInteger(pedidoId) && pedidoId > 0 ? await db.pedido.findFirst({
    where: { id: pedidoId, estado: "PENDIENTE", OR: [{ ventaId: null }, { venta: { estado: { not: "CANCELADA" } } }] },
    include: { cliente: true, producto: true }
  }) : null;
  if (!pedido) notFound();
  const destino = volver === "inicio" ? "/" : "/pedidos";

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={CalendarClock} accent={Pencil} tone="teal" />
        <h1 className="min-w-0 flex-1 text-3xl font-bold text-[var(--brand)]">Modificar entrega</h1>
        <Link className="ui-icon-button" href={destino} aria-label="Volver"><ArrowLeft aria-hidden="true" className="size-5" /></Link>
      </header>
      <form action={editarFechaEntrega.bind(null, pedido.id)} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <input name="volver" type="hidden" value={volver === "inicio" ? "inicio" : "pedidos"} />
        <div><h2 className="font-bold">{pedido.cliente.nombre}</h2><p className="text-sm text-[var(--text-muted)]">{pedido.producto.nombre} · {formatCantidadVenta(pedido.piezas, pedido.piezasPorUnidad)}</p></div>
        <div>
          <label className="ui-label" htmlFor="fechaEntrega">Nueva fecha de entrega</label>
          <input className="ui-input mt-2" id="fechaEntrega" name="fechaEntrega" type="date" required defaultValue={dateInputValue(pedido.fechaEntrega)} />
        </div>
        <button className="ui-button-primary gap-2" type="submit"><Save aria-hidden="true" className="size-5" />Guardar fecha</button>
        <Link className="ui-button-secondary" href={destino}>Cancelar</Link>
      </form>
    </main>
  );
}
