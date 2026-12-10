"use client";

import { useState } from "react";
import { formatCantidadVenta } from "@/lib/formatters";

export function PiezasField({ defaultPiezas = 1, value, onChange, piezasPorUnidad = 1, name = "piezas", id = "piezas" }: {
  defaultPiezas?: number;
  value?: string;
  onChange?: (value: string) => void;
  piezasPorUnidad?: number;
  name?: string;
  id?: string;
}) {
  const [piezas, setPiezas] = useState(String(defaultPiezas));
  const actual = value ?? piezas;
  const cantidad = Number(actual) || 0;
  const cambiar = (next: string) => {
    setPiezas(next);
    onChange?.(next);
  };

  return (
    <div>
      <label className="ui-label" htmlFor={id}>{piezasPorUnidad === 12 ? "Docenas" : "Piezas"}</label>
      <input className="ui-input mt-2" id={id} inputMode="numeric" min="1" step="1" name={name} placeholder={piezasPorUnidad === 12 ? "Cantidad de docenas" : "Cantidad de piezas"} required type="number" value={actual} onChange={(event) => cambiar(event.target.value)} aria-describedby={`${id}-resumen`} />
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={piezasPorUnidad === 12 ? "Cantidades de docenas" : "Cantidades de piezas"}>
        {(piezasPorUnidad === 12 ? [1, 2, 3, 4] : [1, 6, 12, 24]).map((valor) => (
          <button className="ui-button-secondary min-h-10 px-3 text-sm" key={valor} type="button" aria-pressed={cantidad === valor} onClick={() => cambiar(String(valor))}>
            {piezasPorUnidad === 12 ? `${valor} ${valor === 1 ? "docena" : "docenas"}` : valor === 12 ? "12 · 1 docena" : valor === 24 ? "24 · 2 docenas" : `${valor} ${valor === 1 ? "pieza" : "piezas"}`}
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-2xl bg-[var(--primary-soft)] p-3 font-bold text-[var(--primary)]" id={`${id}-resumen`} role="status">
        {Number.isInteger(cantidad) && cantidad > 0 ? `Cantidad: ${formatCantidadVenta(cantidad, piezasPorUnidad)}` : `Escribe la cantidad de ${piezasPorUnidad === 12 ? "docenas" : "piezas"}.`}
      </p>
    </div>
  );
}
