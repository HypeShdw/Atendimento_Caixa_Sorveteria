import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const saidaSchema = z.object({
  descricao: z.string().trim().min(2, "Informe a descrição").max(120),
  valor: z.coerce.number().positive("O valor deve ser maior que zero"),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const dataParam = searchParams.get("data"); // formato YYYY-MM-DD

  const inicio = dataParam ? new Date(`${dataParam}T00:00:00`) : new Date();
  if (!dataParam) inicio.setHours(0, 0, 0, 0);

  const fim = new Date(inicio);
  fim.setHours(23, 59, 59, 999);

  const [comandasFechadas, saidas] = await Promise.all([
    prisma.comanda.findMany({
      where: {
        status: "FECHADA",
        dataFechamento: { gte: inicio, lte: fim },
      },
      include: { pagamentos: true },
      orderBy: { dataFechamento: "desc" },
    }),

    prisma.saidaCaixa.findMany({
      where: {
        dataSaida: { gte: inicio, lte: fim },
      },
      orderBy: { dataSaida: "desc" },
    }),
  ]);

  const totais = {
    PIX: 0,
    DINHEIRO: 0,
    DEBITO: 0,
    CREDITO: 0,
    TOTAL_VENDAS: 0,
    TOTAL_SAIDAS: 0,
    SALDO_DINHEIRO: 0,
  };

  for (const c of comandasFechadas) {
    const val = Number(c.valorTotal);
    totais.TOTAL_VENDAS += val;

    if (c.pagamentos && c.pagamentos.length > 0) {
      for (const p of c.pagamentos) {
        if (p.formaPagamento in totais) {
          totais[p.formaPagamento] += Number(p.valor);
        }
      }
    } else if (c.formaPagamento && c.formaPagamento in totais) {
      // Fallback para comandas antigas fechadas antes dessa atualização
      totais[c.formaPagamento] += val;
    }
  }

  for (const s of saidas) {
    totais.TOTAL_SAIDAS += Number(s.valor);
  }

  totais.SALDO_DINHEIRO = totais.DINHEIRO - totais.TOTAL_SAIDAS;

  return NextResponse.json({
    totais,
    comandas: comandasFechadas.map((c) => ({
      ...c,
      valorTotal: Number(c.valorTotal),
    })),
    saidas: saidas.map((s) => ({
      ...s,
      valor: Number(s.valor),
    })),
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = saidaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const saida = await prisma.saidaCaixa.create({
      data: {
        usuarioId: session.userId,
        descricao: parsed.data.descricao,
        valor: parsed.data.valor.toFixed(2),
      },
    });

    return NextResponse.json(
      { ...saida, valor: Number(saida.valor) },
      { status: 201 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erro ao registrar saída" },
      { status: 500 }
    );
  }
}