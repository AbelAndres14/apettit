"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Banknote, Landmark, Package, Plus, Wallet, X } from "@/components/AppIcon";
import { moneyFormatter } from "@/lib/formatters";
import { PiezasField } from "@/components/PiezasField";

type ProductoOption = {
  id: number;
  label: string;
  precioVenta: number;
  piezasPorUnidad: number;
};

type LineaInicial = { productoId: number; piezas: number };
type Linea = { key: number; productoId: string; piezas: string };

const money = moneyFormatter;

export function CambioPendienteFields({ productos, defaultProductoId, defaultPiezas = 1, defaultProductos = [] }: { productos: ProductoOption[]; defaultProductoId?: number; defaultPiezas?: number; defaultProductos?: LineaInicial[] }) {
  const iniciales = defaultProductos.length ? defaultProductos : defaultProductoId ? [{ productoId: defaultProductoId, piezas: defaultPiezas }] : [{ productoId: 0, piezas: defaultPiezas }];
  const [siguiente, setSiguiente] = useState(iniciales.length + 1);
  const [lineas, setLineas] = useState<Linea[]>(iniciales.map((linea, index) => ({ key: index + 1, productoId: linea.productoId ? String(linea.productoId) : "", piezas: String(linea.piezas || 1) })));
  const [estado, setEstado] = useState("PAGADA");
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [deboCambio, setDeboCambio] = useState(false);
  const [montoRecibido, setMontoRecibido] = useState(0);

  function actualizar(key: number, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((linea) => linea.key === key ? { ...linea, ...cambios } : linea));
  }

  const total = useMemo(() => lineas.reduce((suma, linea) => {
    const producto = productos.find((item) => item.id === Number(linea.productoId));
    return suma + (producto?.precioVenta || 0) * (Number(linea.piezas) || 0);
  }, 0), [lineas, productos]);
  const cambio = useMemo(() => Math.max(0, montoRecibido - total), [montoRecibido, total]);
  const puedeDeberCambio = estado === "PAGADA" && metodoPago === "EFECTIVO";

  return (
    <>
      <fieldset className="grid grid-cols-2 gap-3">
        <label className="ui-button-secondary">
          <input className="mr-2" checked={estado === "PAGADA"} name="estado" type="radio" value="PAGADA" onChange={(event) => setEstado(event.target.value)} />
          <Banknote aria-hidden="true" className="mr-2 size-4" />
          Contado
        </label>
      </fieldset>

      {estado === "PAGADA" ? (
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="ui-label col-span-2">Forma de pago</legend>
          <label className="ui-button-secondary">
            <input className="mr-2" checked={metodoPago === "EFECTIVO"} name="metodoPago" type="radio" value="EFECTIVO" onChange={(event) => setMetodoPago(event.target.value)} />
            <Banknote aria-hidden="true" className="mr-2 size-4" />
            Efectivo
          </label>
          <label className="ui-button-secondary">
            <input className="mr-2" checked={metodoPago === "TRANSFERENCIA"} name="metodoPago" type="radio" value="TRANSFERENCIA" onChange={(event) => setMetodoPago(event.target.value)} />
            <Landmark aria-hidden="true" className="mr-2 size-4" />
            Transferencia
          </label>
        </fieldset>
      ) : null}

      <fieldset className="grid gap-3">
        <legend className="ui-label inline-flex items-center gap-1">Productos de la venta <Package aria-hidden="true" className="size-4" /></legend>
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
                {productos.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
              <PiezasField value={linea.piezas} onChange={(piezas) => actualizar(linea.key, { piezas })} piezasPorUnidad={producto?.piezasPorUnidad || 1} id={`venta-piezas-${linea.key}`} />
            </div>
          );
        })}
        <button className="ui-button-secondary gap-2" type="button" onClick={() => { setLineas((actuales) => [...actuales, { key: siguiente, productoId: "", piezas: "1" }]); setSiguiente((actual) => actual + 1); }}><Plus aria-hidden="true" className="size-4" />Agregar otro producto</button>
        {productos.length === 0 ? <Link className="text-sm font-bold text-[var(--primary)]" href="/productos">Agregar productos</Link> : null}
        <p className="rounded-2xl bg-[var(--primary-soft)] p-3 text-right font-bold text-[var(--primary)]">Total de la venta: {money.format(total)}</p>
      </fieldset>

      {puedeDeberCambio ? (
        <fieldset className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
          <label className="ui-button-secondary sm:mb-0">
            <input className="mr-2" checked={deboCambio} name="cambioPendiente" type="checkbox" onChange={(event) => setDeboCambio(event.target.checked)} />
            <Wallet aria-hidden="true" className="mr-2 size-4" />
            Debo cambio
          </label>
          <div>
            <label className="ui-label" htmlFor="montoRecibido">Billete / pago recibido</label>
            <input className="ui-input mt-2" disabled={!deboCambio} id="montoRecibido" min="0" name="montoRecibido" placeholder="0.00" step="0.01" type="number" value={montoRecibido || ""} onChange={(event) => setMontoRecibido(Number(event.target.value) || 0)} />
          </div>
          {deboCambio ? <p className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-700 sm:col-span-2">Cambio pendiente: {money.format(cambio)}</p> : null}
        </fieldset>
      ) : null}
    </>
  );
}
