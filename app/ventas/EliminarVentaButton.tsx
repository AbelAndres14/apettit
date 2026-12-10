"use client";

import { eliminarVenta } from "./actions";
import { Trash2 } from "@/components/AppIcon";
import { ConfirmSubmitButton } from "@/components/ConfirmSubmitButton";

export function EliminarVentaButton({ ventaId, total, redirectTo = "/ventas" }: { ventaId: number; total: string; redirectTo?: string }) {
  return (
    <form action={eliminarVenta}>
      <input name="ventaId" type="hidden" value={ventaId} />
      <input name="confirmacion" type="hidden" value="CONFIRMAR" />
      <input name="redirectTo" type="hidden" value={redirectTo} />
      <ConfirmSubmitButton
        className="ui-button-danger min-h-10 gap-2 px-3 py-2 text-sm"
        title="Eliminar venta"
        description={`La venta por ${total} dejará de contar en los saldos y reportes. Podrás recuperarla desde Ventas eliminadas.`}
        confirmLabel="Eliminar venta"
      >
        <Trash2 aria-hidden="true" className="size-4" />
        Eliminar
      </ConfirmSubmitButton>
    </form>
  );
}
