import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

const loginSchema = z.object({
  login: z.string().min(1, "Informe o login"),
  senha: z.string().min(1, "Informe a senha"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const usuario = await prisma.usuario.findUnique({
      where: { login: parsed.data.login },
    });

    if (!usuario || !usuario.ativo) {
      return NextResponse.json(
        { error: "Usuário ou senha inválidos" },
        { status: 401 }
      );
    }

    const senhaCorreta = await bcrypt.compare(parsed.data.senha, usuario.senhaHash);
    if (!senhaCorreta) {
      return NextResponse.json(
        { error: "Usuário ou senha inválidos" },
        { status: 401 }
      );
    }

    await createSession({
      userId: usuario.id,
      nome: usuario.nome,
      login: usuario.login,
      permissao: usuario.permissao,
    });

    return NextResponse.json({
      user: {
        id: usuario.id,
        nome: usuario.nome,
        login: usuario.login,
        permissao: usuario.permissao,
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao fazer login" }, { status: 500 });
  }
}