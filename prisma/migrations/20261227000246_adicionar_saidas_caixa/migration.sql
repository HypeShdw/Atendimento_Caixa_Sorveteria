-- CreateTable
CREATE TABLE "SaidaCaixa" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "dataSaida" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaidaCaixa_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "SaidaCaixa" ADD CONSTRAINT "SaidaCaixa_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
