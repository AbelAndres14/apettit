import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeftRight, ArrowRight, CalendarClock, CalendarDays, ChartNoAxesCombined, Check, ChevronRight, Home, LogOut, Package, PackageCheck, Plus, ShoppingBasket, SlidersHorizontal, Sparkles, Tags, TrendingUp, WandSparkles, Wallet, Wrench } from "@/components/AppIcon";
import { SectionIcon } from "@/components/SectionIcon";
import { logout } from "@/app/login/actions";
import { formatCantidadVenta, formatPiezas, fullDateFormatter } from "@/lib/formatters";
import { dateInputValue } from "@/lib/timezone";
import { obtenerPedidosPage } from "@/lib/pedidos";

export const dynamic = "force-dynamic";

const items: { icon: LucideIcon; accent: LucideIcon; tone: "teal" | "blue" | "amber" | "green" | "violet" | "coral" | "rose"; title: string; description: string; href: string }[] = [
  { icon: CalendarClock, accent: Plus, tone: "teal", title: "Agendar venta", description: "Programa ventas para entregar", href: "/pedidos" },
  { icon: PackageCheck, accent: Check, tone: "green", title: "Entregados y pagos", description: "Historial de ventas entregadas", href: "/pedidos/entregados" },
  { icon: ArrowLeftRight, accent: Wallet, tone: "amber", title: "Cambios", description: "Cambio pendiente por entregar", href: "/cambios" },
  { icon: ShoppingBasket, accent: Tags, tone: "blue", title: "Productos", description: "Catálogo y precios de venta", href: "/productos" },
  { icon: ChartNoAxesCombined, accent: TrendingUp, tone: "violet", title: "Reportes", description: "Ventas, cobros y deudores", href: "/reportes" },
  { icon: SlidersHorizontal, accent: Sparkles, tone: "coral", title: "Configuración", description: "Logo, negocio y datos bancarios", href: "/configuracion" }
];

export default async function MasPage() {
  const [pedidos] = await obtenerPedidosPage("", 1, 100);
  const fechaProduccion = pedidos[0]?.fechaEntrega || null;
  const fechaProduccionClave = fechaProduccion ? dateInputValue(fechaProduccion) : null;
  const pedidosProduccion = fechaProduccionClave
    ? pedidos.filter((pedido) => dateInputValue(pedido.fechaEntrega) === fechaProduccionClave)
    : [];
  const produccionPorProducto = new Map<string, { nombre: string; cantidad: number; piezasPorUnidad: number; piezas: number }>();
  for (const pedido of pedidosProduccion) {
    for (const producto of pedido.productos) {
      const clave = `${producto.productoId}-${producto.piezasPorUnidad}`;
      const actual = produccionPorProducto.get(clave);
      if (actual) {
        actual.cantidad += producto.piezas;
        actual.piezas += producto.piezas * producto.piezasPorUnidad;
      } else {
        produccionPorProducto.set(clave, {
          nombre: producto.nombre,
          cantidad: producto.piezas,
          piezasPorUnidad: producto.piezasPorUnidad,
          piezas: producto.piezas * producto.piezasPorUnidad
        });
      }
    }
  }
  const produccion = [...produccionPorProducto.values()].sort((a, b) => b.piezas - a.piezas);
  const piezasProduccion = produccion.reduce((total, producto) => total + producto.piezas, 0);

  return (
    <main className="app-page">
      <header className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
        <SectionIcon icon={Wrench} accent={WandSparkles} tone="coral" />
        <div className="min-w-0 flex-1">
          <p className="ui-label">Más opciones</p>
          <h1 className="truncate text-3xl font-bold text-[var(--brand)]">Herramientas</h1>
          <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">Todo lo que no usas a cada minuto.</p>
        </div>
        <Link className="ui-icon-button" href="/" aria-label="Inicio" title="Inicio">
          <Home aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <section className="grid gap-3">
        {items.map(({ icon, accent, tone, title, description, href }) => (
          <Link className="menu-link-card flex min-h-24 items-center gap-4 rounded-[1.75rem] bg-white p-4 shadow-sm transition duration-150 active:scale-[0.99]" href={href} key={href}>
            <SectionIcon icon={icon} accent={accent} tone={tone} />
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-[var(--text-main)]">{title}</span>
              <span className="ui-label mt-1 block">{description}</span>
            </span>
            <span className="menu-link-arrow" aria-hidden="true"><ArrowRight className="size-5" /></span>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 rounded-[2rem] bg-white p-5 shadow-sm" aria-label="Producción del día">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]" aria-hidden="true">
              <CalendarDays className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="ui-label">Preparar primero</p>
              <h2 className="truncate text-xl font-bold text-[var(--brand)]">Producción del día</h2>
              <p className="text-sm text-[var(--text-muted)]">
                {fechaProduccion ? `Entrega más cercana: ${fullDateFormatter.format(fechaProduccion)}` : "No hay entregas pendientes"}
              </p>
            </div>
          </div>
          <Link className="ui-icon-button size-10 shrink-0" href="/pedidos" aria-label="Ver pedidos" title="Ver pedidos">
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </div>

        {produccion.length === 0 ? (
          <p className="rounded-2xl bg-[var(--app-bg)] p-4 text-sm text-[var(--text-muted)]">No hay productos pendientes de preparar.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {produccion.map((producto) => (
              <article className="flex items-center gap-3 rounded-2xl bg-[var(--app-bg)] p-3" key={`${producto.nombre}-${producto.piezasPorUnidad}`}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[var(--primary)] shadow-sm" aria-hidden="true">
                  <Package className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold text-[var(--text-main)]">{producto.nombre}</h3>
                  <p className="text-sm text-[var(--text-muted)]">Preparar {formatCantidadVenta(producto.cantidad, producto.piezasPorUnidad)}</p>
                </div>
              </article>
            ))}
          </div>
        )}

        {produccion.length > 0 ? <p className="border-t border-[var(--border-soft)] pt-3 text-sm font-bold text-[var(--text-main)]">Total: {formatPiezas(piezasProduccion)}</p> : null}
      </section>

      <form action={logout}>
        <button className="ui-button-secondary w-full gap-2" type="submit">
          <LogOut aria-hidden="true" className="size-5" />
          Salir
        </button>
      </form>
    </main>
  );
}


