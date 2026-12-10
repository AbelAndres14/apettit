ALTER TABLE "Venta" ADD COLUMN "eliminadoEn" DATETIME;
ALTER TABLE "Venta" ADD COLUMN "estadoAnterior" TEXT;
CREATE INDEX "Venta_eliminadoEn_idx" ON "Venta"("eliminadoEn");
