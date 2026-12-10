import { z } from "zod";
import { fechaEntregaSchema } from "./entregas";

export const pedidoSchema = z.object({
  clienteId: z.coerce.number().int().positive("Selecciona un cliente."),
  productoId: z.coerce.number().int().positive("Selecciona un producto."),
  piezas: z.coerce.number().int().positive("Las piezas deben ser mayor a 0."),
  fechaEntrega: fechaEntregaSchema,
  notas: z.string().trim().optional()
});
