import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const itemSchema = z.object({
  produtoId: z.coerce.number().int().positive("Selecione um produto"),
  quantidade: z.coerce.number().positive("Informe uma quantidade ou peso válido"),
  observacao: z.string().trim().max(150).optional().nullable(),
});

async function recalcularTotal(comandaId: number) {
  const itens = await prisma.itemComanda.findMany({
    where: { comandaId },
    select: { subtotal: true },
  });

  const total = itens.reduce((acc, item) => acc + Number(item.subtotal), 0);

  return prisma.comanda.update({
    where: { id: comandaId },
    data: { valorTotal: total.toFixed(2) },
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const comandaId = Number(id);
  if (!Number.isInteger(comandaId)) {
    return NextResponse.json({ error: "Comanda inválida" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = itemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const produto = await prisma.produto.findUnique({
      where: { id: parsed.data.produtoId },
    });

    if (!produto || !produto.ativo) {
      return NextResponse.json(
        { error: "Produto não encontrado" },
        { status: 404 }
      );
    }

    const precoUnitario = Number(produto.preco);
    const subtotal = parsed.data.quantidade * precoUnitario;

    const item = await prisma.itemComanda.create({
      data: {
        comandaId,
        produtoId: produto.id,
        quantidade: parsed.data.quantidade.toFixed(3),
        precoUnitario: precoUnitario.toFixed(2),
        subtotal: subtotal.toFixed(2),
        observacao: parsed.data.observacao || null,
      },
      include: { produto: true },
    });

    await recalcularTotal(comandaId);

    return NextResponse.json(
      {
        ...item,
        quantidade: Number(item.quantidade),
        precoUnitario: Number(item.precoUnitario),
        subtotal: Number(item.subtotal),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erro ao lançar item" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const comandaId = Number(id);
  const { searchParams } = new URL(req.url);
  const itemId = Number(searchParams.get("itemId"));

  if (!Number.isInteger(comandaId) || !Number.isInteger(itemId)) {
    return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  }

  await prisma.itemComanda.delete({
    where: { id: itemId },
  });

  await recalcularTotal(comandaId);

  return NextResponse.json({ ok: true });
}