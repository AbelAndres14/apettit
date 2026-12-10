import { z } from "zod";
import { dateInputValue, parseDateInput } from "@/lib/timezone";

export const fechaEntregaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona una fecha de entrega válida.")
  .refine((value) => dateInputValue(parseDateInput(value, new Date(0))) === value, "Selecciona una fecha de entrega válida.")
  .transform((value) => parseDateInput(value));

export const fechaEntregaOpcionalSchema = z.preprocess((value) => value === "" || value == null ? undefined : value, fechaEntregaSchema.optional());
export const pedidoIdOpcionalSchema = z.preprocess((value) => value === "" || value == null ? undefined : value, z.coerce.number().int().positive().optional());
