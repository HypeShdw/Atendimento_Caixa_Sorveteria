"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  Package,
  Receipt,
  BarChart3,
  FileText,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";

const LINKS = [
  { href: "/comandas", label: "Comandas", icon: ClipboardList },
  { href: "/produtos", label: "Produtos", icon: Package },
  { href: "/resumo", label: "Resumo de Caixa", icon: Receipt },
  { href: "/graficos", label: "Gráficos", icon: BarChart3 },
  { href: "/notas-fiscais", label: "Notas Fiscais", icon: FileText },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuAberto, setMenuAberto] = useState(false);
  const [minimizada, setMinimizada] = useState(false);

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function renderSidebar(mobile = false) {
    const recolhida = !mobile && minimizada;

    return (
      <div
        className={`flex flex-col h-full bg-slate-900 text-slate-100 transition-all duration-200 ${
          recolhida ? "w-20 p-3" : "w-60 p-4"
        }`}
      >
        <div
          className={`mb-8 flex items-center ${
            recolhida ? "justify-center" : "justify-between px-2"
          }`}
        >
          {!recolhida && (
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight truncate">
                Paletitas
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Sistema de Caixa
              </p>
            </div>
          )}

          {!mobile && (
            <button
              type="button"
              onClick={() => setMinimizada((prev) => !prev)}
              title={recolhida ? "Expandir menu" : "Minimizar menu"}
              aria-label={recolhida ? "Expandir menu" : "Minimizar menu"}
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
            >
              {recolhida ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1">
          {LINKS.map((item) => {
            const ativo =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuAberto(false)}
                title={recolhida ? item.label : undefined}
                className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                  recolhida ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
                } ${
                  ativo
                    ? "bg-white text-slate-900"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon size={18} className="shrink-0" />
                {!recolhida && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={sair}
          title={recolhida ? "Sair" : undefined}
          className={`flex items-center rounded-lg text-sm font-medium text-slate-300 hover:bg-red-600/20 hover:text-red-300 transition-colors mt-4 ${
            recolhida ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
          }`}
        >
          <LogOut size={18} className="shrink-0" />
          {!recolhida && <span>Sair</span>}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Sidebar Desktop */}
      <aside className="hidden md:block sticky top-0 h-screen shrink-0">
        {renderSidebar(false)}
      </aside>

      {/* Sidebar Mobile (overlay) */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="relative z-10">{renderSidebar(true)}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMenuAberto(false)}
          />
          <button
            type="button"
            onClick={() => setMenuAberto(false)}
            className="fixed top-4 right-4 z-20 bg-white text-slate-900 p-2 rounded-full shadow"
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>
      )}

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
          <span className="font-bold">Paletitas</span>
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            className="p-1.5 rounded-lg hover:bg-slate-800"
            aria-label="Abrir menu"
          >
            <Menu size={22} />
          </button>
        </header>

        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}