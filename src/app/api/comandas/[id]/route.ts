import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const pagamentoItemSchema = z.object({
  formaPagamento: z.enum(["PIX", "DINHEIRO", "DEBITO", "CREDITO"]),
  valor: z.coerce.number().positive("O valor do pagamento deve ser maior que zero"),
});

const updateSchema = z.object({
  acao: z.enum(["FECHAR", "CANCELAR"]),
  formaPagamento: z.enum(["PIX", "DINHEIRO", "DEBITO", "CREDITO"]).optional(),
  pagamentos: z.array(pagamentoItemSchema).optional(),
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
      return NextResponse.json(
        { error: parsed.error.issues[0].message || "Dados inválidos" },
        { status: 400 }
      );
    }

    if (parsed.data.acao === "CANCELAR") {
      const comanda = await prisma.comanda.update({
        where: { id: comandaId },
        data: { status: "CANCELADA" },
      });
      return NextResponse.json({
        ...comanda,
        valorTotal: Number(comanda.valorTotal),
      });
    }

    // Fechar comanda
    const comandaAtual = await prisma.comanda.findUnique({
      where: { id: comandaId },
    });

    if (!comandaAtual) {
      return NextResponse.json({ error: "Comanda não encontrada" }, { status: 404 });
    }

    const totalComanda = Number(comandaAtual.valorTotal);
    const listaPagamentos =
      parsed.data.pagamentos && parsed.data.pagamentos.length > 0
        ? parsed.data.pagamentos
        : parsed.data.formaPagamento
        ? [{ formaPagamento: parsed.data.formaPagamento, valor: totalComanda }]
        : [];

    if (listaPagamentos.length === 0) {
      return NextResponse.json(
        { error: "Informe pelo menos uma forma de pagamento" },
        { status: 400 }
      );
    }

    const somaPagamentos = listaPagamentos.reduce((acc, p) => acc + p.valor, 0);
    if (Math.abs(somaPagamentos - totalComanda) > 0.01) {
      return NextResponse.json(
        {
          error: `A soma dos pagamentos (R$ ${somaPagamentos
            .toFixed(2)
            .replace(".", ",")}) precisa ser igual ao total da comanda (R$ ${totalComanda
            .toFixed(2)
            .replace(".", ",")}).`,
        },
        { status: 400 }
      );
    }

    const comanda = await prisma.$transaction(async (tx) => {
      await tx.pagamentoComanda.deleteMany({ where: { comandaId } });

      await tx.pagamentoComanda.createMany({
        data: listaPagamentos.map((p) => ({
          comandaId,
          formaPagamento: p.formaPagamento,
          valor: p.valor.toFixed(2),
        })),
      });

      return tx.comanda.update({
        where: { id: comandaId },
        data: {
          status: "FECHADA",
          formaPagamento: listaPagamentos[0].formaPagamento,
          dataFechamento: new Date(),
        },
        include: { pagamentos: true },
      });
    });

    return NextResponse.json({
      ...comanda,
      valorTotal: Number(comanda.valorTotal),
      pagamentos: comanda.pagamentos.map((p) => ({
        ...p,
        valor: Number(p.valor),
      })),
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