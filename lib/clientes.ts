import { db } from "./db";
import { cambioPendienteVentas, fechaSaldoMasViejo, saldoVentas } from "./saldos";

function normalizarNombre(nombre: string) {
  return nombre.trim().toLocaleLowerCase("es-MX").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function listarClientesActivos() {
  return db.cliente.findMany({ where: { activo: true }, orderBy: { nombre: "asc" } });
}

export async function resolverClienteId(formData: FormData) {
  const clienteId = Number(formData.get("clienteId"));
  if (Number.isSafeInteger(clienteId) && clienteId > 0) {
    const existente = await db.cliente.findUnique({ where: { id: clienteId, activo: true }, select: { id: true } });
    if (existente) return existente.id;
  }

  const nombre = String(formData.get("clienteBusqueda") || "").trim();
  if (nombre.length < 2) throw new Error("Escribe el nombre del cliente.");
  const clientes = await db.cliente.findMany({ where: { activo: true }, select: { id: true, nombre: true } });
  const buscado = normalizarNombre(nombre);
  const existente = clientes.find((cliente) => normalizarNombre(cliente.nombre) === buscado);
  if (existente) return existente.id;

  const creado = await db.cliente.create({ data: { nombre } });
  return creado.id;
}

export async function listarClientesConEstado(q: string) {
  const where = {
    activo: true,
    ...(q ? { OR: [{ nombre: { contains: q } }, { telefono: { contains: q } }] } : {})
  };

  const clientes = await db.cliente.findMany({
    where,
    orderBy: [{ nombre: "asc" }],
    include: {
      _count: { select: { ventas: { where: { estado: { not: "CANCELADA" } } } } },
      ventas: {
        where: {
          estado: { not: "CANCELADA" },
          OR: [{ estado: { in: ["FIADA", "PARCIAL"] } }, { cambioPendiente: true }]
        },
        include: { pagos: true }
      }
    }
  });

  return clientes
    .map((cliente) => {
      const saldo = saldoVentas(cliente.ventas);
      const cambioPendiente = cambioPendienteVentas(cliente.ventas);
      const deudaMasVieja = fechaSaldoMasViejo(cliente.ventas);
      return { ...cliente, cambioPendiente, deudaMasVieja, saldo };
    })
    .sort((a, b) => {
      if (a.saldo > 0 && b.saldo <= 0) return -1;
      if (a.saldo <= 0 && b.saldo > 0) return 1;
      if (a.deudaMasVieja && b.deudaMasVieja) return a.deudaMasVieja.getTime() - b.deudaMasVieja.getTime();
      return a.nombre.localeCompare(b.nombre);
    });
}
