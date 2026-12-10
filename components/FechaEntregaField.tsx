export function FechaEntregaField({ defaultValue, pedidoId }: { defaultValue?: string; pedidoId?: string | string[] }) {
  const pedidoIds = pedidoId ? (Array.isArray(pedidoId) ? pedidoId : [pedidoId]) : [];
  return (
    <div>
      {pedidoIds.map((id) => <input key={id} name="pedidoId" type="hidden" value={id} />)}
      <label className="ui-label" htmlFor="fechaEntrega">Fecha de entrega {pedidoIds.length ? "" : "(opcional)"}</label>
      <input className="ui-input mt-2" id="fechaEntrega" name="fechaEntrega" type="date" defaultValue={defaultValue} required={pedidoIds.length > 0} aria-describedby="fechaEntrega-ayuda" />
      <p className="mt-2 text-sm text-[var(--text-muted)]" id="fechaEntrega-ayuda">Si eliges una fecha, solo queda agendada: el ticket y el pago se registran al entregarla. El método de pago seleccionado arriba solo se usa si guardas sin fecha.</p>
    </div>
  );
}
