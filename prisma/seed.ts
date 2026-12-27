import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const senhaHash = await bcrypt.hash("paletitas123", 10);

  await prisma.usuario.upsert({
    where: { login: "admin" },
    update: { senhaHash, ativo: true },
    create: {
      nome: "Administrador",
      login: "admin",
      senhaHash,
      permissao: "GERENTE",
      ativo: true,
    },
  });

  console.log("Usuário admin criado/atualizado com sucesso!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });