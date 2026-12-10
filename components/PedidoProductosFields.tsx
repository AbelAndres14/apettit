"use client";

import { useState } from "react";
import { Package, Plus, X } from "@/components/AppIcon";
import { PiezasField } from "@/components/PiezasField";
import { formatMoney } from "@/lib/formatters";
import { piezasPorUnidadProducto } from "@/lib/unidades-producto";

type ProductoOption = { id: number; nombre: string; precioVenta: number };
type Linea = { key: number; productoId: string; piezas: string };

export function PedidoProductosFields({ productos }: { productos: ProductoOption[] }) {
  const [siguiente, setSiguiente] = useState(2);
  const [lineas, setLineas] = useState<Linea[]>([{ key: 1, productoId: "", piezas: "1" }]);

  function actualizar(key: number, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((linea) => linea.key === key ? { ...linea, ...cambios } : linea));
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="ui-label inline-flex items-center gap-1">Productos del pedido <Package aria-hidden="true" className="size-4" /></legend>
      {lineas.map((linea, index) => {
        const producto = productos.find((item) => item.id === Number(linea.productoId));
        return (
          <div className="grid gap-3 rounded-2xl bg-[var(--app-bg)] p-4" key={linea.key}>
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold text-[var(--text-main)]">Producto {index + 1}</p>
              {lineas.length > 1 ? <button className="ui-button-compact gap-1" type="button" onClick={() => setLineas((actuales) => actuales.filter((item) => item.key !== linea.key))}><X aria-hidden="true" className="size-4" />Quitar</button> : null}
            </div>
            <select className="ui-input" name="productoId" required value={linea.productoId} onChange={(event) => actualizar(linea.key, { productoId: event.target.value })}>
              <option value="">Selecciona producto</option>
              {productos.map((item) => <option key={item.id} value={item.id}>{item.nombre} · {formatMoney(item.precioVenta)}</option>)}
            </select>
            <PiezasField value={linea.piezas} onChange={(piezas) => actualizar(linea.key, { piezas })} piezasPorUnidad={piezasPorUnidadProducto(producto?.nombre || "")} id={`pedido-piezas-${linea.key}`} />
          </div>
        );
      })}
      <button className="ui-button-secondary gap-2" type="button" onClick={() => { setLineas((actuales) => [...actuales, { key: siguiente, productoId: "", piezas: "1" }]); setSiguiente((actual) => actual + 1); }}><Plus aria-hidden="true" className="size-4" />Agregar otro producto</button>
    </fieldset>
  );
}
