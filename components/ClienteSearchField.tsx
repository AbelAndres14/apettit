"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type ClienteOption = {
  id: number;
  nombre: string;
  telefono?: string | null;
};

function normalizar(texto: string) {
  return texto
    .trim()
    .toLocaleLowerCase("es-MX")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function ClienteSearchField({ clientes, defaultClienteId }: { clientes: ClienteOption[]; defaultClienteId?: number }) {
  const clienteDefault = clientes.find((cliente) => cliente.id === defaultClienteId);
  const [query, setQuery] = useState(clienteDefault?.nombre || "");
  const [clienteId, setClienteId] = useState(clienteDefault ? String(clienteDefault.id) : "");
  const [mostrarSinCoincidencias, setMostrarSinCoincidencias] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ultimoValorRef = useRef(query);
  const resultados = useMemo(() => {
    const texto = normalizar(query);
    if (!texto) return [];
    const empiezaCon = clientes.filter((cliente) => normalizar(cliente.nombre).startsWith(texto));
    const contiene = clientes.filter((cliente) => !normalizar(cliente.nombre).startsWith(texto) && normalizar(cliente.nombre).includes(texto));
    return [...empiezaCon, ...contiene].slice(0, 6);
  }, [clientes, query]);

  useEffect(() => {
    if (!query.trim() || clienteId || resultados.length > 0) {
      setMostrarSinCoincidencias(false);
      return;
    }

    setMostrarSinCoincidencias(true);
    const timeout = window.setTimeout(() => setMostrarSinCoincidencias(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [clienteId, query, resultados.length]);

  const actualizarBusqueda = useCallback((valor: string) => {
    const cliente = clientes.find((opcion) => normalizar(opcion.nombre) === normalizar(valor));
    ultimoValorRef.current = valor;
    setQuery(valor);
    setClienteId(cliente ? String(cliente.id) : "");
  }, [clientes]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const sincronizar = () => {
      ultimoValorRef.current = input.value;
      actualizarBusqueda(input.value);
    };
    const revisarValor = () => {
      if (input.value !== ultimoValorRef.current) sincronizar();
    };
    input.addEventListener("input", sincronizar);
    input.addEventListener("change", sincronizar);
    input.addEventListener("keyup", sincronizar);
    const intervalo = window.setInterval(revisarValor, 80);
    return () => {
      input.removeEventListener("input", sincronizar);
      input.removeEventListener("change", sincronizar);
      input.removeEventListener("keyup", sincronizar);
      window.clearInterval(intervalo);
    };
  }, [actualizarBusqueda]);

  return (
    <div className="relative">
      <label className="ui-label" htmlFor="clienteBusqueda">
        Cliente
      </label>
      <input
        aria-autocomplete="list"
        aria-controls="clientes-sugerencias"
        aria-expanded={Boolean(query.trim() && clienteId === "" && (resultados.length > 0 || mostrarSinCoincidencias))}
        autoCapitalize="none"
        autoComplete="new-password"
        autoCorrect="off"
        className="ui-input mt-2"
        id="clienteBusqueda"
        name="clienteBusqueda"
        placeholder="Escribe el nombre del cliente"
        ref={inputRef}
        required
        role="combobox"
        spellCheck={false}
        value={query}
        onInput={(event) => actualizarBusqueda(event.currentTarget.value)}
        onChange={(event) => actualizarBusqueda(event.target.value)}
        onKeyUp={(event) => actualizarBusqueda(event.currentTarget.value)}
      />
      <p className="mt-2 text-xs text-[var(--text-muted)]">Puedes elegir una sugerencia o continuar con un nombre nuevo.</p>
      <select className="sr-only" name="clienteId" value={clienteId} onChange={() => {}} tabIndex={-1}>
        <option value="">Selecciona cliente</option>
        {clientes.map((cliente) => (
          <option key={cliente.id} value={cliente.id}>
            {cliente.nombre}
          </option>
        ))}
      </select>
      {query.trim() && clienteId === "" && (resultados.length > 0 || mostrarSinCoincidencias) ? (
        <div className="absolute inset-x-0 top-full z-30 mt-3 overflow-hidden rounded-[1.75rem] border border-[var(--border-soft)] bg-white shadow-[0_18px_45px_rgba(47,36,28,0.16)]" id="clientes-sugerencias" role="listbox">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-soft)] bg-gradient-to-r from-[var(--primary-soft)] to-white px-4 py-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--primary)]">Sugerencias</p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Elige una sugerencia o usa el nombre escrito</p>
            </div>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[var(--primary)] shadow-sm">{resultados.length}</span>
          </div>
          {resultados.length === 0 ? <p className="px-4 py-4 text-sm text-[var(--text-muted)]">No hay coincidencias; se guardará este nombre.</p> : (
            <div className="grid gap-1.5 p-2">
              {resultados.map((cliente) => (
                <button
                  className="group flex items-center gap-3 rounded-2xl border border-transparent px-3 py-3 text-left transition hover:border-[var(--border-soft)] hover:bg-[var(--primary-soft)] focus:border-[var(--primary)] focus:bg-[var(--primary-soft)] focus:outline-none"
                  key={cliente.id}
                  role="option"
                  aria-selected={false}
                  type="button"
                  onClick={() => {
                    setClienteId(String(cliente.id));
                    setQuery(cliente.nombre);
                    ultimoValorRef.current = cliente.nombre;
                  }}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--brand)] text-sm font-extrabold text-white shadow-sm">{cliente.nombre.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-[var(--text-main)]">{cliente.nombre}</span>
                    {cliente.telefono ? <span className="block truncate text-sm text-[var(--text-muted)]">{cliente.telefono}</span> : <span className="block text-xs text-[var(--text-muted)]">Seleccionar cliente</span>}
                  </span>
                  <span className="text-lg text-[var(--primary)] transition-transform group-hover:translate-x-1">→</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

