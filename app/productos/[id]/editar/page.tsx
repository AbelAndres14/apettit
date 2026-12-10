import Link from "next/link";
import { notFound } from "next/navigation";
import { editarProducto } from "../../actions";
import { ArrowLeft, HandCoins, Package, Pencil, Save } from "@/components/AppIcon";
import { PackageSearch } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function EditarProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productoId = Number(id);
  const producto = Number.isInteger(productoId) && productoId > 0
    ? await db.producto.findUnique({ where: { id: productoId } })
    : null;

  if (!producto?.activo) notFound();

  const guardar = editarProducto.bind(null, producto.id);

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={PackageSearch} accent={Pencil} tone="blue" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Productos</p>
          <h1 className="text-3xl font-bold text-[var(--brand)]">Editar producto</h1>
        </div>
        <Link className="ui-icon-button" href="/productos" aria-label="Volver a productos" title="Volver">
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <form action={guardar} className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="nombre">
            Nombre <Package aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" defaultValue={producto.nombre} id="nombre" name="nombre" required minLength={2} />
        </div>
        <div>
          <label className="ui-label inline-flex items-center gap-1" htmlFor="precioVenta">
            Precio MXN <HandCoins aria-hidden="true" className="size-4" />
          </label>
          <input className="ui-input mt-2" defaultValue={Number(producto.precioVenta)} id="precioVenta" name="precioVenta" inputMode="decimal" min="0.01" required step="0.01" type="number" />
        </div>
        <button className="ui-button-primary gap-2" type="submit">
          <Save aria-hidden="true" className="size-5" />
          Guardar cambios
        </button>
        <Link className="ui-button-secondary" href="/productos">Cancelar</Link>
      </form>
    </main>
  );
}
