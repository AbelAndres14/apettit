import { entregarPedido } from "@/app/pedidos/actions";
import { ConfirmSubmitButton } from "./ConfirmSubmitButton";

export function EntregarPedidoForm({ pedidoId, cliente, inicio = false }: { pedidoId: number; cliente: string; inicio?: boolean }) {
  return (
    <form action={entregarPedido}>
      <input name="pedidoId" type="hidden" value={pedidoId} />
      <input name="confirmacion" type="hidden" value="CONFIRMAR" />
      <input name="volver" type="hidden" value={inicio ? "inicio" : "pedidos"} />
      <label className="ui-label mb-2 block" htmlFor={`metodoPago-${pedidoId}`}>Método de pago al entregar</label>
      <select className="ui-input mb-2 min-h-10 text-sm" defaultValue="EFECTIVO" id={`metodoPago-${pedidoId}`} name="metodoPago">
        <option value="EFECTIVO">Efectivo</option>
        <option value="TRANSFERENCIA">Transferencia</option>
        <option value="TARJETA">Tarjeta</option>
        <option value="OTRO">Otro</option>
      </select>
      <ConfirmSubmitButton className="ui-button-secondary w-full min-h-10 px-3 text-sm" title="Entregar y registrar venta" description={`Confirma que entregaste el pedido de ${cliente}. Si aún no tiene ticket, se creará uno; cualquier saldo pendiente se pagará con el método elegido.`} confirmLabel="Entregar y registrar venta">Marcar entregado</ConfirmSubmitButton>
    </form>
  );
}
