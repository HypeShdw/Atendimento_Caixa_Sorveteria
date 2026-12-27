import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const createComandaSchema = z.object({
  numeroComanda: z.coerce.number().int().positive("Informe um número válido"),
  clienteNome: z.string().trim().max(100).optional().nullable(),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const comandas = await prisma.comanda.findMany({
    where:
      status === "ABERTA" || status === "FECHADA" || status === "CANCELADA"
        ? { status }
        : undefined,
    include: {
      itens: {
        include: { produto: true },
        orderBy: { criadoEm: "asc" },
      },
    },
    orderBy: { dataAbertura: "desc" },
  });

  const formatadas = comandas.map((c) => ({
    ...c,
    valorTotal: Number(c.valorTotal),
    itens: c.itens.map((item) => ({
      ...item,
      quantidade: Number(item.quantidade),
      precoUnitario: Number(item.precoUnitario),
      subtotal: Number(item.subtotal),
      produto: {
        ...item.produto,
        preco: Number(item.produto.preco),
      },
    })),
  }));

  return NextResponse.json(formatadas);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createComandaSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const comanda = await prisma.comanda.create({
      data: {
        usuarioId: session.userId,
        numeroComanda: parsed.data.numeroComanda,
        clienteNome: parsed.data.clienteNome || null,
        status: "ABERTA",
        valorTotal: "0.00",
      },
      include: {
        itens: { include: { produto: true } },
      },
    });

    return NextResponse.json(
      { ...comanda, valorTotal: Number(comanda.valorTotal) },
      { status: 201 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erro ao abrir comanda" },
      { status: 500 }
    );
  }
}