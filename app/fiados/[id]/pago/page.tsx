import Link from "next/link";
import { notFound } from "next/navigation";
import { PagoFiadoCambioFields } from "./PagoFiadoCambioFields";
import { registrarPagoFiado } from "../../actions";
import { ArrowLeft, Banknote, ReceiptText, Save } from "@/components/AppIcon";
import { CreditCard, HandCoins } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { db } from "@/lib/db";
import { formatCantidadVenta, moneyFormatter } from "@/lib/formatters";
import { saldoVenta } from "@/lib/saldos";

export const dynamic = "force-dynamic";

const money = moneyFormatter;

export default async function PagoFiadoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ volver?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const volver = query.volver === "entregados" ? "entregados" : "fiados";
  const ventaId = Number(id);
  const venta = Number.isInteger(ventaId)
    ? await db.venta.findUnique({
        where: { id: ventaId },
        include: { cliente: true, detalles: { include: { producto: true } }, pagos: true }
      })
    : null;

  if (!venta || venta.estado === "CANCELADA") notFound();

  const pendiente = saldoVenta(venta);
  const detalle = venta.detalles[0];

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={HandCoins} accent={CreditCard} tone="amber" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Abono a crédito</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Registrar pago</h1>
        </div>
        <Link className="ui-icon-button" href={volver === "entregados" ? "/pedidos/entregados" : "/fiados"} aria-label="Volver" title="Volver">
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <section className="rounded-[2rem] bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
            <ReceiptText className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="ui-label">{venta.cliente.nombre}</p>
            <h2 className="mt-1 text-3xl font-bold text-[var(--brand)]">{money.format(Math.max(0, pendiente))}</h2>
            <p className="ui-label mt-2">
              {detalle ? `${detalle.producto.nombre} · ${formatCantidadVenta(detalle.cantidad, detalle.piezasPorUnidad)}` : venta.observaciones || "Crédito"}
            </p>
          </div>
        </div>
      </section>

      <form action={registrarPagoFiado} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <div>
          <p className="ui-label">Pago recibido</p>
          <h2 className="text-xl font-bold text-[var(--brand)]">Cuanto abono?</h2>
        </div>
        <input name="ventaId" type="hidden" value={venta.id} />
        <input name="volver" type="hidden" value={volver} />

        <PagoFiadoCambioFields pendiente={Math.max(0, pendiente)} />

        <button className="ui-button-primary gap-2" type="submit">
          <Save aria-hidden="true" className="size-5" />
          Guardar pago
        </button>
      </form>
    </main>
  );
}
