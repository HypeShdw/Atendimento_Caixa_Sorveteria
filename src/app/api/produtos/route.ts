import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const produtoSchema = z.object({
  codigoBalanca: z.string().trim().max(20).optional().nullable(),
  nome: z.string().trim().min(2, "Nome obrigatório").max(100),
  categoria: z.string().trim().min(2, "Categoria obrigatória").max(50),
  tipoVenda: z.enum(["PESO", "UNIDADE"]),
  preco: z.coerce.number().positive("O preço deve ser maior que zero"),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const produtos = await prisma.produto.findMany({
    where: { ativo: true },
    orderBy: [{ categoria: "asc" }, { nome: "asc" }],
  });

  return NextResponse.json(
    produtos.map((p) => ({ ...p, preco: Number(p.preco) }))
  );
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = produtoSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const produto = await prisma.produto.create({
      data: {
        codigoBalanca: parsed.data.codigoBalanca || null,
        nome: parsed.data.nome,
        categoria: parsed.data.categoria,
        tipoVenda: parsed.data.tipoVenda,
        preco: parsed.data.preco.toFixed(2),
        ativo: true,
      },
    });

    return NextResponse.json(
      { ...produto, preco: Number(produto.preco) },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Já existe um produto com esse código de balança" },
        { status: 409 }
      );
    }
    console.error(err);
    return NextResponse.json({ error: "Erro ao cadastrar produto" }, { status: 500 });
  }
}