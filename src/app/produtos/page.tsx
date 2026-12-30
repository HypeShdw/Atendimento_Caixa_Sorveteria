"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  LogOut,
  BarChart3,
  Pencil,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
type Produto = {
  id: number;
  codigoBalanca: string | null;
  nome: string;
  categoria: string;
  tipoVenda: "PESO" | "UNIDADE";
  preco: number;
};

const FORM_INICIAL = {
  codigoBalanca: "",
  nome: "",
  categoria: "Sorvetes",
  tipoVenda: "UNIDADE" as "PESO" | "UNIDADE",
  preco: "",
};

export default function ProdutosPage() {
  const router = useRouter();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [form, setForm] = useState(FORM_INICIAL);
  const [editId, setEditId] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);

async function carregarProdutos() {
    const res = await fetch("/api/produtos");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setProdutos(data);
    setLoading(false);
  }

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      const res = await fetch("/api/produtos");
      if (!ativo) return;

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      const data = await res.json();
      if (!ativo) return;

      setProdutos(data);
      setLoading(false);
    }

    inicializar();

    return () => {
      ativo = false;
    };
  }, [router]);
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");

    const payload = {
      codigoBalanca: form.codigoBalanca || null,
      nome: form.nome,
      categoria: form.categoria,
      tipoVenda: form.tipoVenda,
      preco: Number(form.preco.replace(",", ".")),
    };

    const url = editId ? `/api/produtos/${editId}` : "/api/produtos";
    const method = editId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      setErro(data.error || "Erro ao salvar produto");
      return;
    }

    setForm(FORM_INICIAL);
    setEditId(null);
    carregarProdutos();
  }

  function editarProduto(p: Produto) {
    setEditId(p.id);
    setForm({
      codigoBalanca: p.codigoBalanca ?? "",
      nome: p.nome,
      categoria: p.categoria,
      tipoVenda: p.tipoVenda,
      preco: p.preco.toFixed(2),
    });
  }

  async function excluirProduto(id: number) {
    if (!confirm("Deseja realmente excluir este produto?")) return;
    await fetch(`/api/produtos/${id}`, { method: "DELETE" });
    carregarProdutos();
  }

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <AppShell>
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Produtos</h1>
            <p className="text-xs text-slate-500">Sorveteria Paletitas</p>
          </div>
          <Link
            href="/resumo"
            className="flex items-center gap-1.5 text-sm text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200"
          >
            <BarChart3 size={16} /> Resumo
          </Link>
          
          <button
            onClick={sair}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-200"
          >
            <LogOut size={16} /> Sair
          </button>
        </header>

        <section className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Plus size={18} />
            {editId ? "Editar produto" : "Cadastrar produto"}
          </h2>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 md:grid-cols-6 gap-3"
          >
            <input
              type="text"
              placeholder="Cód. Balança"
              value={form.codigoBalanca}
              onChange={(e) => setForm({ ...form, codigoBalanca: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Nome do produto"
              required
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Categoria"
              required
              value={form.categoria}
              onChange={(e) => setForm({ ...form, categoria: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <select
              value={form.tipoVenda}
              onChange={(e) =>
                setForm({
                  ...form,
                  tipoVenda: e.target.value as "PESO" | "UNIDADE",
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="UNIDADE">Unidade</option>
              <option value="PESO">Peso (kg)</option>
            </select>
            <input
              type="text"
              placeholder="Preço (ex: 69.90)"
              required
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />

            <div className="md:col-span-6 flex items-center gap-2">
              <button
                type="submit"
                className="bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold px-5 py-2 rounded-lg"
              >
                {editId ? "Salvar alterações" : "Adicionar"}
              </button>
              {editId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditId(null);
                    setForm(FORM_INICIAL);
                  }}
                  className="text-sm text-slate-600 px-4 py-2 rounded-lg border border-slate-300"
                >
                  Cancelar
                </button>
              )}
              {erro && <span className="text-sm text-red-600">{erro}</span>}
            </div>
          </form>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3">Cód.</th>
                <th className="p-3">Nome</th>
                <th className="p-3">Categoria</th>
                <th className="p-3">Tipo</th>
                <th className="p-3">Preço</th>
                <th className="p-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    Carregando...
                  </td>
                </tr>
              ) : produtos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    Nenhum produto cadastrado.
                  </td>
                </tr>
              ) : (
                produtos.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3 text-slate-600">{p.codigoBalanca || "-"}</td>
                    <td className="p-3 font-medium text-slate-900">{p.nome}</td>
                    <td className="p-3 text-slate-600">{p.categoria}</td>
                    <td className="p-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          p.tipoVenda === "PESO"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {p.tipoVenda === "PESO" ? "Por kg" : "Unidade"}
                      </span>
                    </td>
                    <td className="p-3 font-medium text-slate-900">
                      R$ {p.preco.toFixed(2).replace(".", ",")}
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        onClick={() => editarProduto(p)}
                        className="text-slate-600 hover:text-blue-600"
                        title="Editar"
                      >
                        <Pencil size={16} className="inline" />
                      </button>
                      <button
                        onClick={() => excluirProduto(p.id)}
                        className="text-slate-600 hover:text-red-600"
                        title="Excluir"
                      >
                        <Trash2 size={16} className="inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    </main>
    </AppShell>
  );
}