"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { auditMoney, registrarLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { productoSchema } from "@/lib/validators/productos";

export async function crearProducto(formData: FormData) {
  const producto = productoSchema.parse({
    nombre: formData.get("nombre"),
    precioVenta: formData.get("precioVenta")
  });

  const creado = await db.producto.create({
    data: {
      nombre: producto.nombre,
      precioVenta: producto.precioVenta,
      costo: 0
    }
  });
  await registrarLog({ accion: "crear", entidad: "Producto", entidadId: creado.id, detalle: `Producto: ${creado.nombre} | Precio: ${auditMoney.format(Number(creado.precioVenta))}` });

  revalidatePath("/");
  revalidatePath("/productos");
  redirect("/productos?guardado=producto");
}

export async function editarProducto(id: number, formData: FormData) {
  if (!Number.isInteger(id) || id <= 0) notFound();

  const producto = productoSchema.parse({
    nombre: formData.get("nombre"),
    precioVenta: formData.get("precioVenta")
  });
  const existente = await db.producto.findUnique({ where: { id } });
  if (!existente?.activo) notFound();

  const actualizado = await db.producto.update({ where: { id }, data: producto });
  await registrarLog({
    accion: "editar",
    entidad: "Producto",
    entidadId: id,
    detalle: `Producto: ${existente.nombre} → ${actualizado.nombre} | Precio: ${auditMoney.format(Number(existente.precioVenta))} → ${auditMoney.format(Number(actualizado.precioVenta))}`
  });

  revalidatePath("/", "layout");
  redirect("/productos?guardado=producto");
}
