import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const updateSchema = z.object({
  codigoBalanca: z.string().trim().max(20).optional().nullable(),
  nome: z.string().trim().min(2).max(100),
  categoria: z.string().trim().min(2).max(50),
  tipoVenda: z.enum(["PESO", "UNIDADE"]),
  preco: z.coerce.number().positive(),
});

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const produtoId = Number(id);
  if (!Number.isInteger(produtoId)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const produto = await prisma.produto.update({
      where: { id: produtoId },
      data: {
        codigoBalanca: parsed.data.codigoBalanca || null,
        nome: parsed.data.nome,
        categoria: parsed.data.categoria,
        tipoVenda: parsed.data.tipoVenda,
        preco: parsed.data.preco.toFixed(2),
      },
    });

    return NextResponse.json({ ...produto, preco: Number(produto.preco) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao atualizar produto" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const produtoId = Number(id);
  if (!Number.isInteger(produtoId)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  await prisma.produto.update({
    where: { id: produtoId },
    data: { ativo: false },
  });

  return NextResponse.json({ ok: true });
}