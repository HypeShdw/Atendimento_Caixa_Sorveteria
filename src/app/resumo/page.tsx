"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Package, LogOut, MinusCircle } from "lucide-react";

type ComandaFechada = {
  id: number;
  numeroComanda: number;
  clienteNome: string | null;
  formaPagamento: string | null;
  valorTotal: number;
  dataFechamento: string;
};

type Saida = {
  id: number;
  descricao: string;
  valor: number;
  dataSaida: string;
};

type ResumoData = {
  totais: {
    PIX: number;
    DINHEIRO: number;
    DEBITO: number;
    CREDITO: number;
    TOTAL_VENDAS: number;
    TOTAL_SAIDAS: number;
    SALDO_DINHEIRO: number;
  };
  comandas: ComandaFechada[];
  saidas: Saida[];
};

const fmt = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

export default function ResumoPage() {
  const router = useRouter();
  const [data, setData] = useState<ResumoData | null>(null);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState("");

  async function carregar() {
    const res = await fetch("/api/resumo");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    setData(await res.json());
  }

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      const res = await fetch("/api/resumo");
      if (!ativo) return;
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json: ResumoData = await res.json();
      if (ativo) setData(json);
    }

    inicializar();
    return () => {
      ativo = false;
    };
  }, [router]);

  async function registrarSaida(e: React.FormEvent) {
    e.preventDefault();
    setErro("");

    const res = await fetch("/api/resumo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        descricao,
        valor: Number(valor.replace(",", ".")),
      }),
    });

    const json = await res.json();
    if (!res.ok) {
      setErro(json.error || "Erro ao registrar saída");
      return;
    }

    setDescricao("");
    setValor("");
    carregar();
  }

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Resumo de Caixa (Hoje)</h1>
            <p className="text-xs text-slate-500">Sorveteria Paletitas</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/comandas"
              className="flex items-center gap-1.5 text-sm text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <ClipboardList size={16} /> Comandas
            </Link>
            <Link
              href="/produtos"
              className="flex items-center gap-1.5 text-sm text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <Package size={16} /> Produtos
            </Link>
            <button
              onClick={sair}
              className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <LogOut size={16} /> Sair
            </button>
          </div>
        </header>

        {!data ? (
          <p className="text-center text-slate-500 py-10">Carregando resumo...</p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Total Vendas</p>
                <p className="text-2xl font-bold text-emerald-700">{fmt(data.totais.TOTAL_VENDAS)}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">PIX</p>
                <p className="text-xl font-bold text-slate-900">{fmt(data.totais.PIX)}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Crédito / Débito</p>
                <p className="text-xl font-bold text-slate-900">
                  {fmt(data.totais.CREDITO + data.totais.DEBITO)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Saldo em Dinheiro</p>
                <p className="text-xl font-bold text-sky-700">{fmt(data.totais.SALDO_DINHEIRO)}</p>
                <p className="text-[11px] text-slate-400">
                  Dinheiro {fmt(data.totais.DINHEIRO)} - Saídas {fmt(data.totais.TOTAL_SAIDAS)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
                <h2 className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <MinusCircle size={18} className="text-red-500" /> Registrar saída de caixa
                </h2>
                <form onSubmit={registrarSaida} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Descrição (ex: Gelo)"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Valor"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg"
                  >
                    Lançar
                  </button>
                </form>
                {erro && <p className="text-sm text-red-600">{erro}</p>}

                <ul className="divide-y divide-slate-100 text-sm">
                  {data.saidas.length === 0 ? (
                    <li className="py-3 text-slate-500 text-center">Nenhuma saída hoje.</li>
                  ) : (
                    data.saidas.map((s) => (
                      <li key={s.id} className="py-2 flex justify-between">
                        <span className="text-slate-700">{s.descricao}</span>
                        <span className="font-semibold text-red-600">- {fmt(s.valor)}</span>
                      </li>
                    ))
                  )}
                </ul>
              </section>

              <section className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <h2 className="font-semibold text-slate-800">Comandas fechadas hoje</h2>
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.comandas.length === 0 ? (
                    <li className="py-3 text-slate-500 text-center">Nenhuma comanda fechada hoje.</li>
                  ) : (
                    data.comandas.map((c) => (
                      <li key={c.id} className="py-2 flex justify-between items-center">
                        <div>
                          <span className="font-medium text-slate-900">
                            Comanda #{c.numeroComanda}
                          </span>
                          <span className="text-xs text-slate-500 ml-2">
                            {c.formaPagamento || "-"}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-900">{fmt(c.valorTotal)}</span>
                      </li>
                    ))
                  )}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}