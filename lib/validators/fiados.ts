import { z } from "zod";
import { parseDateInput } from "@/lib/timezone";
import { fechaEntregaOpcionalSchema, pedidoIdOpcionalSchema } from "./entregas";

export const fiadoSchema = z.object({
  clienteId: z.coerce.number().int().positive("Selecciona un cliente."),
  productoId: z.coerce.number().int().positive("Selecciona un producto."),
  piezas: z.coerce.number().int().positive("Las piezas deben ser mayor a 0."),
  abonoInicial: z.preprocess((value) => value === "" || value == null ? 0 : value, z.coerce.number().finite().min(0, "El abono no puede ser negativo.")),
  metodoPago: z.preprocess((value) => value == null || value === "" ? "EFECTIVO" : value, z.enum(["EFECTIVO", "TRANSFERENCIA"])),
  fechaEntrega: fechaEntregaOpcionalSchema,
  pedidoId: pedidoIdOpcionalSchema,
  fecha: z.preprocess((value) => parseDateInput(value), z.date())
});

export const pagoFiadoSchema = z.object({
  ventaId: z.coerce.number().int().positive("Selecciona una venta."),
  monto: z.coerce.number().positive("El pago debe ser mayor a 0."),
  metodo: z.enum(["EFECTIVO", "TRANSFERENCIA", "TARJETA", "OTRO"]),
  cambioPendiente: z.preprocess((value) => value === "on", z.boolean()),
  montoRecibido: z.preprocess((value) => (value === "" || value == null ? 0 : value), z.coerce.number().min(0))
}).superRefine((pago, ctx) => {
  if (pago.cambioPendiente && pago.montoRecibido <= 0) {
    ctx.addIssue({ code: "custom", message: "Escribe con cuanto te pagaron.", path: ["montoRecibido"] });
  }
}).transform((pago) => ({ ...pago, montoRecibido: pago.cambioPendiente ? pago.montoRecibido : 0 }));
