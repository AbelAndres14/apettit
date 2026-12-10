"use client";

import Link from "next/link";
import { useState } from "react";
import { Package } from "@/components/AppIcon";
import { PiezasField } from "@/components/PiezasField";
import { moneyFormatter } from "@/lib/formatters";
import { piezasPorUnidadProducto } from "@/lib/unidades-producto";

export function ProductoCreditoFields({ productos, defaultProductoId, defaultPiezas, mostrarAbono = false }: {
  productos: { id: number; nombre: string; precioVenta: number }[];
  defaultProductoId?: number;
  defaultPiezas: number;
  mostrarAbono?: boolean;
}) {
  const [productoId, setProductoId] = useState(defaultProductoId ? String(defaultProductoId) : "");
  const [piezas, setPiezas] = useState(String(defaultPiezas));
  const [abono, setAbono] = useState("");
  const producto = productos.find((item) => item.id === Number(productoId));
  const total = Math.round((producto?.precioVenta || 0) * (Number(piezas) || 0) * 100) / 100;
  const abonoMonto = Number(abono) || 0;

  return (
    <>
      <div>
        <label className="ui-label inline-flex items-center gap-1" htmlFor="productoId">Producto <Package aria-hidden="true" className="size-4" /></label>
        <select className="ui-input mt-2" value={productoId} onChange={(event) => setProductoId(event.target.value)} id="productoId" name="productoId" required>
          <option value="">Selecciona producto</option>
          {productos.map((item) => <option key={item.id} value={item.id}>{item.nombre} - {moneyFormatter.format(item.precioVenta)}</option>)}
        </select>
        {productos.length === 0 ? <Link className="mt-2 inline-block text-sm font-bold text-[var(--primary)]" href="/productos">Agregar productos</Link> : null}
      </div>
      <PiezasField value={piezas} onChange={setPiezas} piezasPorUnidad={piezasPorUnidadProducto(producto?.nombre || "")} />
      {mostrarAbono ? (
        <fieldset className="grid gap-3 rounded-2xl bg-[var(--app-bg)] p-4">
          <legend className="ui-label">Abono al registrar el crédito</legend>
          <div>
            <label className="ui-label" htmlFor="abonoInicial">Abono inicial MXN (opcional)</label>
            <input className="ui-input mt-2" id="abonoInicial" name="abonoInicial" type="number" inputMode="decimal" min="0" max={total} step="0.01" placeholder="0.00" value={abono} onChange={(event) => setAbono(event.target.value)} aria-describedby="ayuda-abono" />
            <p className="mt-2 text-sm text-[var(--text-muted)]" id="ayuda-abono">Si ya te abonaron, escribe cuánto recibiste. El resto quedará pendiente.</p>
          </div>
          <div>
            <label className="ui-label" htmlFor="metodoPago">Forma de pago del abono</label>
            <select className="ui-input mt-2" id="metodoPago" name="metodoPago" defaultValue="EFECTIVO" disabled={abonoMonto <= 0}>
              <option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>
          <div className="grid gap-1 text-sm" role="status">
            <p>Total: <strong>{moneyFormatter.format(total)}</strong></p>
            <p>Abono inicial: <strong>{moneyFormatter.format(abonoMonto)}</strong></p>
            <p className="text-base font-bold text-[var(--brand)]">Saldo pendiente: {moneyFormatter.format(Math.max(0, total - abonoMonto))}</p>
            {abonoMonto > total ? <p className="font-bold text-red-700">El abono no puede ser mayor al total.</p> : null}
          </div>
        </fieldset>
      ) : null}
    </>
  );
}
