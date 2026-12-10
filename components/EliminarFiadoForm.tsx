"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "@/components/AppIcon";
import { eliminarFiado } from "@/app/fiados/actions";

export function EliminarFiadoForm({ ventaId }: { ventaId: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [eliminado, setEliminado] = useState(false);

  if (eliminado) return null;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const resultado = await eliminarFiado(formData);
      if (!resultado.ok) return;
      setEliminado(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="ventaId" type="hidden" value={ventaId} />
      <input name="confirmacion" type="hidden" value="CONFIRMAR" />
      <button
        className="ui-button-danger gap-2 disabled:cursor-wait disabled:opacity-60"
        type="submit"
        aria-label="Eliminar crédito"
        title="Eliminar crédito"
        disabled={pending}
      >
        <Trash2 aria-hidden="true" className="size-4" />
        {pending ? "Eliminando…" : "Eliminar"}
      </button>
    </form>
  );
}
