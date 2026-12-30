"use client";

import { AppShell } from "@/components/AppShell";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  LogOut,
  Package,
  Receipt,
} from "lucide-react";

type TipoPeriodo = "dia" | "semana" | "mes_atual" | "mes" | "trimestre" | "ano";

type Pagamento = {
  id: number;
  formaPagamento: string;
  valor: number;
};

type ItemComandaResumo = {
  id: number;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
  observacao: string | null;
  produto: {
    id: number;
    nome: string;
    tipoVenda: "PESO" | "UNIDADE";
  };
};

type ComandaFechada = {
  id: number;
  numeroComanda: number;
  clienteNome: string | null;
  valorTotal: number;
  formaPagamento: string | null;
  fechadaEm: string;
  pagamentos: Pagamento[];
  itens: ItemComandaResumo[];
};

type ProdutoVendido = {
  produtoId: number;
  nome: string;
  tipoVenda: "PESO" | "UNIDADE";
  quantidadeTotal: number;
  subtotalTotal: number;
  ocorrencias: number;
};

type SaidaCaixa = {
  id: number;
  descricao: string;
  valor: number;
  criadoEm: string;
};

type ResumoResponse = {
  totalBruto: number;
  totalSaidas: number;
  saldoLiquido: number;
  totaisPorForma: Record<string, number>;
  produtosVendidos: ProdutoVendido[];
  comandasFechadas: ComandaFechada[];
  saidas: SaidaCaixa[];
};

function formatBRL(valor: number) {
  return `R$ ${valor.toFixed(2).replace(".", ",")}`;
}

function obterDataLocalHoje() {
  const agora = new Date();
  return [
    agora.getFullYear(),
    String(agora.getMonth() + 1).padStart(2, "0"),
    String(agora.getDate()).padStart(2, "0"),
  ].join("-");
}

function subscribeVazio() {
  return () => {};
}

function useDataLocalHoje() {
  return useSyncExternalStore(
    subscribeVazio,
    obterDataLocalHoje,
    () => ""
  );
}

export default function ResumoPage() {
  const router = useRouter();
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const hojeLocal = useDataLocalHoje();

  const [periodo, setPeriodo] = useState<TipoPeriodo>("dia");
  const [dataCustom, setDataCustom] = useState("");
  const [mesCustom, setMesCustom] = useState("");
  const [trimestreRef, setTrimestreRef] = useState(1);
  const [anoCustom, setAnoCustom] = useState<number | null>(null);

  const dataRef = dataCustom || hojeLocal;
  const mesRef = mesCustom || (hojeLocal ? hojeLocal.slice(0, 7) : "");
  const anoRef = anoCustom ?? (hojeLocal ? Number(hojeLocal.slice(0, 4)) : 2026);

  const [abaProdutos, setAbaProdutos] = useState<"consolidado" | "comandas">("consolidado");
  const [resumo, setResumo] = useState<ResumoResponse | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [descricaoSaida, setDescricaoSaida] = useState("");
  const [valorSaida, setValorSaida] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!dataRef) return;
    let ativo = true;

    async function buscar() {
      const params = new URLSearchParams({ periodo, data: dataRef });
      if (periodo === "mes" && mesRef) params.set("mes", mesRef);
      if (periodo === "trimestre") {
        params.set("trimestre", String(trimestreRef));
        params.set("ano", String(anoRef));
      }
      if (periodo === "ano") {
        params.set("ano", String(anoRef));
      }

      try {
        const res = await fetch(`/api/resumo?${params.toString()}`);
        if (!ativo) return;
        if (res.status === 401) {
          routerRef.current.push("/login");
          return;
        }
        const data: ResumoResponse = await res.json();
        if (ativo) {
          setResumo(data);
          setErro("");
        }
      } catch {
        if (ativo) setErro("Não foi possível carregar o resumo.");
      }
    }

    buscar();

    return () => {
      ativo = false;
    };
  }, [periodo, dataRef, mesRef, trimestreRef, anoRef, reloadTick]);

  async function adicionarSaida(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const valorNum = Number(valorSaida.replace(",", "."));
    if (!descricaoSaida.trim() || !Number.isFinite(valorNum) || valorNum <= 0) {
      setErro("Informe descrição e valor válido para a saída.");
      return;
    }

    const res = await fetch("/api/resumo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ descricao: descricaoSaida.trim(), valor: valorNum }),
    });
    if (!res.ok) {
      setErro("Erro ao registrar saída de caixa.");
      return;
    }
    setDescricaoSaida("");
    setValorSaida("");
    setReloadTick((t) => t + 1);
  }

  async function excluirSaida(id: number) {
    if (!confirm("Excluir esta saída de caixa?")) return;
    await fetch(`/api/resumo?id=${id}`, { method: "DELETE" });
    setReloadTick((t) => t + 1);
  }

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const formas = ["PIX", "DINHEIRO", "DEBITO", "CREDITO"];

  return (
    <AppShell>
    <main className="min-h-screen bg-slate-100 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Resumo de Caixa</h1>
            <p className="text-xs text-slate-500">Sorveteria Paletitas</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/comandas"
              className="flex items-center gap-1.5 text-sm text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <ArrowLeft size={16} /> Comandas
            </Link>
            <button
              onClick={sair}
              className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <LogOut size={16} /> Sair
            </button>
          </div>
        </header>

        <section className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Período</label>
            <select
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value as TipoPeriodo)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="dia">Dia específico</option>
              <option value="semana">Semana</option>
              <option value="mes_atual">Mês atual (último mês)</option>
              <option value="mes">Mês específico</option>
              <option value="trimestre">Trimestre</option>
              <option value="ano">Ano específico</option>
            </select>
          </div>

          {(periodo === "dia" || periodo === "semana") && (
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {periodo === "semana" ? "Semana de referência" : "Data"}
              </label>
              <input
                type="date"
                value={dataRef}
                onChange={(e) => setDataCustom(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          )}

          {periodo === "mes" && (
            <div>
              <label className="block text-xs text-slate-500 mb-1">Mês</label>
              <input
                type="month"
                value={mesRef}
                onChange={(e) => setMesCustom(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          )}

          {periodo === "trimestre" && (
            <>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Trimestre</label>
                <select
                  value={trimestreRef}
                  onChange={(e) => setTrimestreRef(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value={1}>1º Trimestre (Jan–Mar)</option>
                  <option value={2}>2º Trimestre (Abr–Jun)</option>
                  <option value={3}>3º Trimestre (Jul–Set)</option>
                  <option value={4}>4º Trimestre (Out–Dez)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Ano</label>
                <input
                  type="number"
                  value={anoRef}
                  onChange={(e) => setAnoCustom(Number(e.target.value))}
                  className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </>
          )}

          {periodo === "ano" && (
            <div>
              <label className="block text-xs text-slate-500 mb-1">Ano</label>
              <input
                type="number"
                value={anoRef}
                onChange={(e) => setAnoCustom(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <span className="text-xs text-slate-500">Total bruto</span>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {formatBRL(resumo?.totalBruto ?? 0)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <span className="text-xs text-slate-500">Saídas de caixa</span>
            <p className="text-2xl font-bold text-red-600 mt-1">
              {formatBRL(resumo?.totalSaidas ?? 0)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <span className="text-xs text-slate-500">Saldo líquido</span>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              {formatBRL(resumo?.saldoLiquido ?? 0)}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {formas.map((forma) => (
            <div
              key={forma}
              className="bg-white p-3.5 rounded-xl shadow-sm border border-slate-200"
            >
              <span className="text-xs text-slate-500">{forma}</span>
              <p className="text-lg font-bold text-slate-900 mt-0.5">
                {formatBRL(resumo?.totaisPorForma?.[forma] ?? 0)}
              </p>
            </div>
          ))}
        </section>

        <section className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Package size={18} /> Produtos registrados nas comandas fechadas
            </h2>
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setAbaProdutos("consolidado")}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  abaProdutos === "consolidado"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Consolidado por produto
              </button>
              <button
                type="button"
                onClick={() => setAbaProdutos("comandas")}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  abaProdutos === "comandas"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Por comanda ({resumo?.comandasFechadas.length ?? 0})
              </button>
            </div>
          </div>

          {abaProdutos === "consolidado" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Produto</th>
                    <th className="p-2.5">Qtd / Peso total</th>
                    <th className="p-2.5">Lançamentos</th>
                    <th className="p-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(resumo?.produtosVendidos.length ?? 0) === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500">
                        Nenhum produto vendido no período.
                      </td>
                    </tr>
                  ) : (
                    resumo?.produtosVendidos.map((p) => (
                      <tr key={p.produtoId} className="border-b border-slate-100">
                        <td className="p-2.5 font-medium text-slate-900">{p.nome}</td>
                        <td className="p-2.5 text-slate-700">
                          {p.tipoVenda === "PESO"
                            ? `${p.quantidadeTotal.toFixed(3)} kg`
                            : `${p.quantidadeTotal} un`}
                        </td>
                        <td className="p-2.5 text-slate-500">{p.ocorrencias}</td>
                        <td className="p-2.5 text-right font-semibold text-slate-900">
                          {formatBRL(p.subtotalTotal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-3">
              {(resumo?.comandasFechadas.length ?? 0) === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">
                  Nenhuma comanda fechada no período.
                </p>
              ) : (
                resumo?.comandasFechadas.map((c) => (
                  <div
                    key={c.id}
                    className="border border-slate-200 rounded-lg p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <span className="font-bold text-slate-900">
                          Comanda #{c.numeroComanda}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">
                          {c.clienteNome || "Sem nome"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900">
                          {formatBRL(c.valorTotal)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {c.pagamentos.length > 0
                            ? c.pagamentos
                                .map((p) => `${p.formaPagamento} ${formatBRL(p.valor)}`)
                                .join(" + ")
                            : c.formaPagamento || "—"}
                        </span>
                      </div>
                    </div>

                    <ul className="text-xs text-slate-700 space-y-1 border-t border-slate-100 pt-2">
                      {c.itens.map((item) => (
                        <li key={item.id} className="flex justify-between">
                          <span>
                            {item.produto.nome} (
                            {item.produto.tipoVenda === "PESO"
                              ? `${item.quantidade.toFixed(3)} kg`
                              : `${item.quantidade} un`}
                            )
                            {item.observacao ? ` — ${item.observacao}` : ""}
                          </span>
                          <span className="font-medium">{formatBRL(item.subtotal)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        <section className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <h2 className="font-semibold text-slate-800 flex items-center gap-1.5">
            <Receipt size={18} /> Saídas de caixa / Sangrias
          </h2>

          <form onSubmit={adicionarSaida} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder="Descrição (ex: compra de copos)"
              value={descricaoSaida}
              onChange={(e) => setDescricaoSaida(e.target.value)}
              className="flex-1 min-w-52 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="text"
              required
              placeholder="Valor (ex: 35,00)"
              value={valorSaida}
              onChange={(e) => setValorSaida(e.target.value)}
              className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="submit"
              className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg px-4 py-2 flex items-center gap-1"
            >
              <Plus size={16} /> Registrar saída
            </button>
          </form>

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          <div className="divide-y divide-slate-100">
            {(resumo?.saidas.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500 py-3">Nenhuma saída no período.</p>
            ) : (
              resumo?.saidas.map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{s.descricao}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(s.criadoEm).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-red-600">
                      -{formatBRL(s.valor)}
                    </span>
                    <button
                      onClick={() => excluirSaida(s.id)}
                      className="text-slate-400 hover:text-red-600"
                      title="Excluir saída"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
</AppShell>
  );
}