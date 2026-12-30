"use client";

import { AppShell } from "@/components/AppShell";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Package,
  LogOut,
  BarChart3,
  Scale,
} from "lucide-react";
import { lerPesoDaBalanca } from "@/lib/balanca";

type FormaPagamento = "PIX" | "DINHEIRO" | "DEBITO" | "CREDITO";

type Produto = {
  id: number;
  nome: string;
  tipoVenda: "PESO" | "UNIDADE";
  preco: number;
};

type ItemComanda = {
  id: number;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
  observacao: string | null;
  produto: Produto;
};

type Comanda = {
  id: number;
  numeroComanda: number;
  clienteNome: string | null;
  status: "ABERTA" | "FECHADA" | "CANCELADA";
  valorTotal: number;
  formaPagamento: string | null;
  itens: ItemComanda[];
};

function parseQuantidade(valor: string, tipoVenda?: "PESO" | "UNIDADE") {
  const limpo = valor.trim().replace(",", ".");
  const num = Number(limpo);
  if (!Number.isFinite(num) || num <= 0) return NaN;

  if (tipoVenda === "PESO" && !limpo.includes(".") && num >= 50) {
    return num / 1000;
  }
  return num;
}

export default function ComandasPage() {
  const router = useRouter();
  const quantidadeInputRef = useRef<HTMLInputElement | null>(null);

  const [comandas, setComandas] = useState<Comanda[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);

  const [numeroComanda, setNumeroComanda] = useState("");
  const [clienteNome, setClienteNome] = useState("");

  const [produtoId, setProdutoId] = useState("");
  const [quantidade, setQuantidade] = useState("1");
  const [observacao, setObservacao] = useState("");

  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>("PIX");
  const [dividirPagamento, setDividirPagamento] = useState(false);
  const [formaPagamento2, setFormaPagamento2] = useState<FormaPagamento>("DINHEIRO");
  const [valorPagamento1, setValorPagamento1] = useState("");

  const [portaBalanca, setPortaBalanca] = useState<SerialPort | null>(null);
  const [lendoPeso, setLendoPeso] = useState(false);
  const [erro, setErro] = useState("");

  async function carregarDados() {
    const [resC, resP] = await Promise.all([
      fetch("/api/comandas?status=ABERTA"),
      fetch("/api/produtos"),
    ]);

    if (resC.status === 401 || resP.status === 401) {
      router.push("/login");
      return;
    }

    const listaComandas: Comanda[] = await resC.json();
    const listaProdutos: Produto[] = await resP.json();

    setComandas(listaComandas);
    setProdutos(listaProdutos);

    if (!selecionadaId && listaComandas.length > 0) {
      setSelecionadaId(listaComandas[0].id);
    }
    if (!produtoId && listaProdutos.length > 0) {
      setProdutoId(String(listaProdutos[0].id));
    }
  }

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      const [resC, resP] = await Promise.all([
        fetch("/api/comandas?status=ABERTA"),
        fetch("/api/produtos"),
      ]);
      if (!ativo) return;

      if (resC.status === 401 || resP.status === 401) {
        router.push("/login");
        return;
      }

      const listaComandas: Comanda[] = await resC.json();
      const listaProdutos: Produto[] = await resP.json();
      if (!ativo) return;

      setComandas(listaComandas);
      setProdutos(listaProdutos);

      if (listaComandas.length > 0) setSelecionadaId(listaComandas[0].id);
      if (listaProdutos.length > 0) setProdutoId(String(listaProdutos[0].id));
    }

    inicializar();

    return () => {
      ativo = false;
    };
  }, [router]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        quantidadeInputRef.current?.focus();
        quantidadeInputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const comandaAtual = comandas.find((c) => c.id === selecionadaId) ?? null;
  const produtoSelecionado = produtos.find((p) => String(p.id) === produtoId);

  async function criarComanda(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const res = await fetch("/api/comandas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ numeroComanda, clienteNome }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao criar comanda");

    setNumeroComanda("");
    setClienteNome("");
    setSelecionadaId(data.id);
    carregarDados();
  }

  async function adicionarItem(e: React.FormEvent) {
    e.preventDefault();
    if (!comandaAtual) return;
    setErro("");

    const qtdNormalizada = parseQuantidade(quantidade, produtoSelecionado?.tipoVenda);
    if (!Number.isFinite(qtdNormalizada)) {
      setErro("Informe uma quantidade ou peso válido maior que zero.");
      return;
    }

    const res = await fetch(`/api/comandas/${comandaAtual.id}/itens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        produtoId: Number(produtoId),
        quantidade: qtdNormalizada,
        observacao,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao lançar item");

    setQuantidade(produtoSelecionado?.tipoVenda === "PESO" ? "" : "1");
    setObservacao("");
    await carregarDados();
    setTimeout(() => {
      quantidadeInputRef.current?.focus();
      quantidadeInputRef.current?.select();
    }, 0);
  }

  async function removerItem(itemId: number) {
    if (!comandaAtual) return;
    await fetch(`/api/comandas/${comandaAtual.id}/itens?itemId=${itemId}`, {
      method: "DELETE",
    });
    carregarDados();
  }

  async function conectarBalanca() {
    setErro("");
    const serial = navigator.serial;
    if (!serial) {
      setErro("Seu navegador não suporta leitura de balança (use Chrome ou Edge).");
      return;
    }
    try {
      const port = await serial.requestPort();
      await port.open({ baudRate: 9600 });
      setPortaBalanca(port);
    } catch {
      setErro("Não foi possível conectar à balança. Verifique o cabo e a porta COM.");
    }
  }

  async function capturarPeso() {
    if (!portaBalanca) {
      await conectarBalanca();
      return;
    }
    setErro("");
    setLendoPeso(true);
    try {
      const leitura = await lerPesoDaBalanca(portaBalanca);
      if (leitura.pesoKg !== null && leitura.pesoKg >= 0) {
        setQuantidade(leitura.pesoKg.toFixed(3));
        quantidadeInputRef.current?.focus();
      } else if (leitura.byteCount === 0) {
        setErro(
          "Nenhum byte recebido da balança (timeout). Confira cabo DB9, porta COM e modo RS-232."
        );
      } else {
        setErro(
          `Recebidos ${leitura.byteCount} bytes fora do padrão (${leitura.rawText || "sem texto"}). Confira baudRate.`
        );
      }
    } catch {
      setErro("Erro ao ler a balança. Tente reconectar.");
    } finally {
      setLendoPeso(false);
    }
  }

  async function fecharComanda() {
    if (!comandaAtual) return;
    setErro("");

    const total = comandaAtual.valorTotal;
    const v1 = dividirPagamento
      ? Number(valorPagamento1.replace(",", "."))
      : total;

    if (dividirPagamento && (!Number.isFinite(v1) || v1 <= 0 || v1 >= total)) {
      setErro("No pagamento dividido, informe um valor maior que 0 e menor que o total.");
      return;
    }

    const v2 = Number((total - v1).toFixed(2));
    const mensagemConfirmacao = dividirPagamento
      ? `Fechar comanda #${comandaAtual.numeroComanda} com R$ ${v1
          .toFixed(2)
          .replace(".", ",")} no ${formaPagamento} e R$ ${v2
          .toFixed(2)
          .replace(".", ",")} no ${formaPagamento2}?`
      : `Fechar comanda #${comandaAtual.numeroComanda} no ${formaPagamento}?`;

    if (!confirm(mensagemConfirmacao)) return;

    const pagamentos = dividirPagamento
      ? [
          { formaPagamento, valor: Number(v1.toFixed(2)) },
          { formaPagamento: formaPagamento2, valor: v2 },
        ]
      : [{ formaPagamento, valor: total }];

    const res = await fetch(`/api/comandas/${comandaAtual.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao: "FECHAR", pagamentos }),
    });

    const json = await res.json();
    if (!res.ok) {
      setErro(json.error || "Erro ao fechar comanda");
      return;
    }

    setDividirPagamento(false);
    setValorPagamento1("");
    setSelecionadaId(null);
    carregarDados();
  }

  async function excluirComanda(id: number) {
    if (!confirm("Excluir esta comanda e todos os seus itens?")) return;
    await fetch(`/api/comandas/${id}`, { method: "DELETE" });
    if (selecionadaId === id) setSelecionadaId(null);
    carregarDados();
  }

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const valor1Numerico = Number(valorPagamento1.replace(",", "."));
  const qtdPrevia = produtoSelecionado
    ? parseQuantidade(quantidade, produtoSelecionado.tipoVenda)
    : NaN;

  return (
    <AppShell>
    <main className="min-h-screen bg-slate-100 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Comandas Abertas</h1>
            <p className="text-xs text-slate-500">Sorveteria Paletitas</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/resumo"
              className="flex items-center gap-1.5 text-sm text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <BarChart3 size={16} /> Resumo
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Coluna esquerda: nova comanda + lista */}
          <div className="space-y-4">
            <form
              onSubmit={criarComanda}
              className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-3"
            >
              <h2 className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Plus size={18} /> Nova comanda
              </h2>
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  placeholder="Nº"
                  value={numeroComanda}
                  onChange={(e) => setNumeroComanda(e.target.value)}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Cliente (opcional)"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold py-2 rounded-lg"
              >
                Abrir comanda
              </button>
            </form>

            <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 space-y-2">
              {comandas.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">
                  Nenhuma comanda aberta.
                </p>
              ) : (
                comandas.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelecionadaId(c.id);
                      setErro("");
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition flex justify-between items-center ${
                      selecionadaId === c.id
                        ? "border-pink-500 bg-pink-50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        Comanda #{c.numeroComanda}
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.clienteNome || "Sem nome"} • {c.itens.length} item(ns)
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900 text-sm">
                      R$ {c.valorTotal.toFixed(2).replace(".", ",")}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Coluna direita: detalhes da comanda selecionada */}
          <div className="lg:col-span-2 bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-5">
            {!comandaAtual ? (
              <p className="text-slate-500 text-center py-12">
                Selecione ou abra uma comanda ao lado para lançar itens.
              </p>
            ) : (
              <>
                <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      Comanda #{comandaAtual.numeroComanda}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {comandaAtual.clienteNome || "Cliente não informado"}
                    </p>
                  </div>
                  <button
                    onClick={() => excluirComanda(comandaAtual.id)}
                    className="text-sm text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-red-200 flex items-center gap-1"
                  >
                    <Trash2 size={15} /> Excluir
                  </button>
                </div>

                {/* Lançar item */}
                <form onSubmit={adicionarItem} className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
                    <select
                      value={produtoId}
                      onChange={(e) => {
                        const novoId = e.target.value;
                        setProdutoId(novoId);
                        const prod = produtos.find((p) => String(p.id) === novoId);
                        setQuantidade(prod?.tipoVenda === "PESO" ? "" : "1");
                        setTimeout(() => quantidadeInputRef.current?.focus(), 0);
                      }}
                      className="md:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                    >
                      {produtos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome} — R$ {p.preco.toFixed(2).replace(".", ",")} (
                          {p.tipoVenda === "PESO" ? "kg" : "un"})
                        </option>
                      ))}
                    </select>

                    <input
                      ref={quantidadeInputRef}
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder={
                        produtoSelecionado?.tipoVenda === "PESO"
                          ? "Peso kg (ex: 0.385 ou 385)"
                          : "Qtd"
                      }
                      value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />

                    <input
                      type="text"
                      placeholder="Obs."
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />

                    <button
                      type="submit"
                      className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg px-3 py-2"
                    >
                      Lançar
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {produtoSelecionado && quantidade.trim() !== "" ? (
                      <p className="text-xs text-slate-500">
                        Prévia:{" "}
                        <strong className="text-slate-800">
                          {Number.isFinite(qtdPrevia)
                            ? produtoSelecionado.tipoVenda === "PESO"
                              ? `${qtdPrevia.toFixed(3)} kg`
                              : `${qtdPrevia} un`
                            : "inválido"}
                        </strong>{" "}
                        ={" "}
                        <strong className="text-emerald-700">
                          R${" "}
                          {(
                            (Number.isFinite(qtdPrevia) ? qtdPrevia : 0) *
                            produtoSelecionado.preco
                          )
                            .toFixed(2)
                            .replace(".", ",")}
                        </strong>
                        <span className="ml-2 text-slate-400">(Alt+K foca peso)</span>
                      </p>
                    ) : (
                      <span className="text-xs text-slate-400">Alt+K foca peso/qtd</span>
                    )}

                    {produtoSelecionado?.tipoVenda === "PESO" && (
                      <button
                        type="button"
                        onClick={capturarPeso}
                        disabled={lendoPeso}
                        className="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg px-3 py-1.5 flex items-center gap-1.5"
                        title={portaBalanca ? "Ler peso da balança" : "Conectar balança"}
                      >
                        <Scale size={16} />
                        {lendoPeso
                          ? "Lendo..."
                          : portaBalanca
                          ? "Ler peso da balança"
                          : "Conectar balança"}
                      </button>
                    )}
                  </div>
                </form>

                {erro && <p className="text-sm text-red-600">{erro}</p>}

                {/* Lista de itens */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Produto</th>
                        <th className="p-2.5">Qtd / Peso</th>
                        <th className="p-2.5">Unit.</th>
                        <th className="p-2.5">Subtotal</th>
                        <th className="p-2.5 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comandaAtual.itens.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-slate-500">
                            Nenhum item lançado ainda.
                          </td>
                        </tr>
                      ) : (
                        comandaAtual.itens.map((item) => (
                          <tr key={item.id} className="border-b border-slate-100">
                            <td className="p-2.5 font-medium text-slate-900">
                              {item.produto.nome}
                              {item.observacao && (
                                <span className="block text-xs text-slate-500 font-normal">
                                  {item.observacao}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-slate-700">
                              {item.produto.tipoVenda === "PESO"
                                ? `${item.quantidade.toFixed(3)} kg`
                                : `${item.quantidade}`}
                            </td>
                            <td className="p-2.5 text-slate-600">
                              R$ {item.precoUnitario.toFixed(2).replace(".", ",")}
                            </td>
                            <td className="p-2.5 font-semibold text-slate-900">
                              R$ {item.subtotal.toFixed(2).replace(".", ",")}
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                onClick={() => removerItem(item.id)}
                                className="text-slate-500 hover:text-red-600"
                              >
                                <Trash2 size={15} className="inline" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Fechamento */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-slate-500 block">Total da comanda</span>
                      <span className="text-3xl font-bold text-slate-900">
                        R$ {comandaAtual.valorTotal.toFixed(2).replace(".", ",")}
                      </span>
                    </div>

                    <div className="flex flex-col items-start md:items-end gap-2">
                      <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dividirPagamento}
                          onChange={(e) => setDividirPagamento(e.target.checked)}
                        />
                        Dividir em 2 formas de pagamento
                      </label>

                      <div className="flex items-center gap-2">
                        <select
                          value={formaPagamento}
                          onChange={(e) => setFormaPagamento(e.target.value as FormaPagamento)}
                          className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 bg-white"
                        >
                          <option value="PIX">PIX</option>
                          <option value="DINHEIRO">Dinheiro</option>
                          <option value="DEBITO">Débito</option>
                          <option value="CREDITO">Crédito</option>
                        </select>
                        <button
                          onClick={fecharComanda}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg flex items-center gap-1.5"
                        >
                          <CheckCircle2 size={18} /> Fechar comanda
                        </button>
                      </div>
                    </div>
                  </div>

                  {dividirPagamento && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        placeholder={`Valor no ${formaPagamento} (ex: 20,00)`}
                        value={valorPagamento1}
                        onChange={(e) => setValorPagamento1(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                      <select
                        value={formaPagamento2}
                        onChange={(e) => setFormaPagamento2(e.target.value as FormaPagamento)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                      >
                        <option value="PIX">PIX</option>
                        <option value="DINHEIRO">Dinheiro</option>
                        <option value="DEBITO">Débito</option>
                        <option value="CREDITO">Crédito</option>
                      </select>
                      {valorPagamento1 && Number.isFinite(valor1Numerico) && (
                        <p className="text-xs text-slate-500 md:col-span-2">
                          Restante no {formaPagamento2}:{" "}
                          <strong>
                            R${" "}
                            {Math.max(0, comandaAtual.valorTotal - valor1Numerico)
                              .toFixed(2)
                              .replace(".", ",")}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
    </AppShell>
  );
}