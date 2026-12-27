import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const updateSchema = z.object({
  acao: z.enum(["FECHAR", "CANCELAR"]),
  formaPagamento: z.enum(["PIX", "DINHEIRO", "DEBITO", "CREDITO"]).optional(),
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
  const comandaId = Number(id);
  if (!Number.isInteger(comandaId)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const comanda = await prisma.comanda.update({
      where: { id: comandaId },
      data:
        parsed.data.acao === "FECHAR"
          ? {
              status: "FECHADA",
              formaPagamento: parsed.data.formaPagamento,
              dataFechamento: new Date(),
            }
          : { status: "CANCELADA" },
    });

    return NextResponse.json({
      ...comanda,
      valorTotal: Number(comanda.valorTotal),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erro ao atualizar comanda" },
      { status: 500 }
    );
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
  const comandaId = Number(id);
  if (!Number.isInteger(comandaId)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    await prisma.comanda.delete({ where: { id: comandaId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erro ao excluir comanda" },
      { status: 500 }
    );
  }
}