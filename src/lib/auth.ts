import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Permissao } from "@prisma/client";

const COOKIE_NAME = "paletitas_session";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET não definido no .env");
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: number;
  nome: string;
  login: string;
  permissao: Permissao;
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    // Como a rede local da loja roda em http://192.168.x.x, deixe secure como false
    secure: false,
    maxAge: 60 * 60 * 12,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      userId: Number(payload.userId),
      nome: String(payload.nome),
      login: String(payload.login),
      permissao: payload.permissao as Permissao,
    };
  } catch {
    return null;
  }
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}