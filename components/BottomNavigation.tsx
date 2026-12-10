"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { CalendarClock, ContactRound, HousePlus, LayoutGrid, Plus, ShoppingBasket, Sparkles, Tags, Users } from "@/components/AppIcon";

const navItems = [
  { href: "/", label: "Inicio", icon: HousePlus, accent: Sparkles },
  { href: "/pedidos", label: "Agendar", icon: CalendarClock, accent: Plus },
  { href: "/clientes", label: "Clientes", icon: ContactRound, accent: Users },
  { href: "/mas", label: "Más", icon: LayoutGrid, accent: Tags }
];

export function BottomNavigation() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (pathname === href) return true;
    if (href === "/clientes") return pathname.startsWith("/clientes/");
    if (href === "/pedidos") return pathname.startsWith("/pedidos/") && !pathname.startsWith("/pedidos/entregados");
    if (href === "/mas") return ["/cambios", "/productos", "/reportes", "/configuracion", "/pedidos/entregados"].some((path) => pathname.startsWith(path));
    return false;
  };

  return (
    <nav className="app-bottom-nav" aria-label="Navegación principal">
      <div className="grid grid-cols-[1fr_1fr_72px_1fr_1fr] items-end gap-1">
        {navItems.slice(0, 2).map((item) => (
          <NavItem active={isActive(item.href)} key={item.href} {...item} />
        ))}
        <Link className="app-fab" href="/ventas" aria-label="Nueva venta" title="Nueva venta">
          <span className="app-fab-icon" aria-hidden="true">
            <ShoppingBasket />
            <span><Plus /></span>
          </span>
        </Link>
        {navItems.slice(2).map((item) => (
          <NavItem active={isActive(item.href)} key={item.href} {...item} />
        ))}
      </div>
    </nav>
  );
}

function NavItem({ active, href, icon: Icon, accent: Accent, label }: { active: boolean; href: string; icon: LucideIcon; accent: LucideIcon; label: string }) {
  return (
    <Link aria-current={active ? "page" : undefined} className={`app-nav-item ${active ? "is-active text-[var(--primary)]" : "text-[var(--text-muted)]"}`} href={href}>
      <span className="app-nav-icon" aria-hidden="true">
        <Icon />
        <span><Accent /></span>
      </span>
      <span>{label}</span>
    </Link>
  );
}
