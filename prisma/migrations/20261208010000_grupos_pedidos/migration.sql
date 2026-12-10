ALTER TABLE "Pedido" ADD COLUMN "grupoId" TEXT;
CREATE INDEX "Pedido_grupoId_idx" ON "Pedido"("grupoId");
