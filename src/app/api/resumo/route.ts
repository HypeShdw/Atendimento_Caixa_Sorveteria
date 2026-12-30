import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || "segredo-desenvolvimento-paletitas"
);

async function getUsuarioIdDaSessao(): Promise<number | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("paletitas_session")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    const userId = Number(payload.userId);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}

function calcularIntervalo(searchParams: URLSearchParams) {
  const periodo = searchParams.get("periodo") || "dia";
  const dataRef =
    searchParams.get("data") || new Date().toISOString().slice(0, 10);
  const [anoStr, mesStr, diaStr] = dataRef.split("-").map(Number);

  let inicio: Date;
  let fim: Date;

  if (periodo === "semana") {
    const base = new Date(anoStr, (mesStr || 1) - 1, diaStr || 1, 0, 0, 0, 0);
    const diaSemana = base.getDay();
    inicio = new Date(base);
    inicio.setDate(base.getDate() - diaSemana);
    fim = new Date(inicio);
    fim.setDate(inicio.getDate() + 7);
  } else if (periodo === "mes_atual") {
    const agora = new Date();
    inicio = new Date(agora.getFullYear(), agora.getMonth(), 1, 0, 0, 0, 0);
    fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 1, 0, 0, 0, 0);
  } else if (periodo === "mes") {
    const mesRef =
      searchParams.get("mes") ||
      `${anoStr}-${String(mesStr || 1).padStart(2, "0")}`;
    const [y, m] = mesRef.split("-").map(Number);
    inicio = new Date(y, (m || 1) - 1, 1, 0, 0, 0, 0);
    fim = new Date(y, m || 1, 1, 0, 0, 0, 0);
  } else if (periodo === "trimestre") {
    const y = Number(
      searchParams.get("ano") || anoStr || new Date().getFullYear()
    );
    const q = Number(searchParams.get("trimestre") || 1);
    const mesInicial = (Math.min(Math.max(q, 1), 4) - 1) * 3;
    inicio = new Date(y, mesInicial, 1, 0, 0, 0, 0);
    fim = new Date(y, mesInicial + 3, 1, 0, 0, 0, 0);
  } else if (periodo === "ano") {
    const y = Number(
      searchParams.get("ano") || anoStr || new Date().getFullYear()
    );
    inicio = new Date(y, 0, 1, 0, 0, 0, 0);
    fim = new Date(y + 1, 0, 1, 0, 0, 0, 0);
  } else {
    inicio = new Date(anoStr, (mesStr || 1) - 1, diaStr || 1, 0, 0, 0, 0);
    fim = new Date(anoStr, (mesStr || 1) - 1, (diaStr || 1) + 1, 0, 0, 0, 0);
  }

  return { inicio, fim };
}

export async function GET(req: NextRequest) {
  const usuarioId = await getUsuarioIdDaSessao();
  if (!usuarioId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { inicio, fim } = calcularIntervalo(req.nextUrl.searchParams);

  const [comandasFechadas, saidas] = await Promise.all([
    prisma.comanda.findMany({
      where: {
        status: "FECHADA",
        dataFechamento: { gte: inicio, lt: fim },
      },
      include: {
        pagamentos: true,
        itens: {
          include: { produto: true },
        },
      },
      orderBy: { dataFechamento: "desc" },
    }),
    prisma.saidaCaixa.findMany({
      where: { dataSaida: { gte: inicio, lt: fim } },
      orderBy: { dataSaida: "desc" },
    }),
  ]);

  const totaisPorForma: Record<string, number> = {
    PIX: 0,
    DINHEIRO: 0,
    DEBITO: 0,
    CREDITO: 0,
  };

  const mapaProdutos = new Map<
    number,
    {
      produtoId: number;
      nome: string;
      tipoVenda: "PESO" | "UNIDADE";
      quantidadeTotal: number;
      subtotalTotal: number;
      ocorrencias: number;
    }
  >();

  let totalBruto = 0;

  for (const comanda of comandasFechadas) {
    const valorTotalComanda = Number(comanda.valorTotal);
    totalBruto += valorTotalComanda;

    if (comanda.pagamentos.length > 0) {
      for (const pg of comanda.pagamentos) {
        totaisPorForma[pg.formaPagamento] =
          (totaisPorForma[pg.formaPagamento] ?? 0) + Number(pg.valor);
      }
    } else if (comanda.formaPagamento) {
      totaisPorForma[comanda.formaPagamento] =
        (totaisPorForma[comanda.formaPagamento] ?? 0) + valorTotalComanda;
    }

    for (const item of comanda.itens) {
      const qtd = Number(item.quantidade);
      const sub = Number(item.subtotal);
      const atual = mapaProdutos.get(item.produtoId);
      if (atual) {
        atual.quantidadeTotal += qtd;
        atual.subtotalTotal += sub;
        atual.ocorrencias += 1;
      } else {
        mapaProdutos.set(item.produtoId, {
          produtoId: item.produtoId,
          nome: item.produto.nome,
          tipoVenda: item.produto.tipoVenda,
          quantidadeTotal: qtd,
          subtotalTotal: sub,
          ocorrencias: 1,
        });
      }
    }
  }

  const totalSaidas = saidas.reduce((acc, s) => acc + Number(s.valor), 0);
  const produtosVendidos = Array.from(mapaProdutos.values()).sort(
    (a, b) => b.subtotalTotal - a.subtotalTotal
  );

  return NextResponse.json({
    totalBruto,
    totalSaidas,
    saldoLiquido: totalBruto - totalSaidas,
    totaisPorForma,
    produtosVendidos,
    comandasFechadas: comandasFechadas.map((c) => ({
      ...c,
      valorTotal: Number(c.valorTotal),
      fechadaEm: c.dataFechamento,
      pagamentos: c.pagamentos.map((p) => ({
        ...p,
        valor: Number(p.valor),
      })),
      itens: c.itens.map((i) => ({
        ...i,
        quantidade: Number(i.quantidade),
        precoUnitario: Number(i.precoUnitario),
        subtotal: Number(i.subtotal),
      })),
    })),
    saidas: saidas.map((s) => ({
      ...s,
      valor: Number(s.valor),
      criadoEm: s.dataSaida,
    })),
  });
}

export async function POST(req: NextRequest) {
  const usuarioId = await getUsuarioIdDaSessao();
  if (!usuarioId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const descricao = String(body?.descricao ?? "").trim();
    const valor = Number(body?.valor);

    if (!descricao || !Number.isFinite(valor) || valor <= 0) {
      return NextResponse.json(
        { error: "Descrição e valor válido são obrigatórios." },
        { status: 400 }
      );
    }

    const saida = await prisma.saidaCaixa.create({
      data: {
        descricao,
        valor,
        usuarioId,
      },
    });

    return NextResponse.json(
      { ...saida, valor: Number(saida.valor), criadoEm: saida.dataSaida },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Erro ao registrar saída de caixa." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const usuarioId = await getUsuarioIdDaSessao();
  if (!usuarioId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const idParam = req.nextUrl.searchParams.get("id");
  const id = Number(idParam);

  if (!idParam || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  try {
    await prisma.saidaCaixa.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Saída de caixa não encontrada." },
      { status: 404 }
    );
  }
}