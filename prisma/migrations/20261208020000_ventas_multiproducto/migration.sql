DROP INDEX "Pedido_ventaId_key";
CREATE INDEX "Pedido_ventaId_idx" ON "Pedido"("ventaId");
