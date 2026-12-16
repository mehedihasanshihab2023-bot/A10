import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "./auth";
import type { Role, SessionUser } from "@/types";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

type Handler = (req: Request, ctx?: any) => Promise<Response>;

export function route(handler: Handler) {
  return async (req: Request, ctx?: any) => {
    try {
      return await handler(req, ctx);
    } catch (error: any) {
      if (error instanceof ApiError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      if (error instanceof ZodError) {
        const first = error.issues?.[0];
        return NextResponse.json(
          { error: first?.message || "Invalid request data.", issues: error.issues },
          { status: 422 }
        );
      }
      if (error?.code === 11000) {
        return NextResponse.json(
          { error: "This record already exists. Please refresh and try again." },
          { status: 409 }
        );
      }
      if (error?.name === "CastError") {
        return NextResponse.json({ error: "The requested record was not found." }, { status: 404 });
      }
      console.error("[caresync:api]", error);
      return NextResponse.json(
        { error: "Something went wrong on our side. Please try again." },
        { status: 500 }
      );
    }
  };
}

export async function requireSession(roles?: Role[]): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "Please sign in to continue.");
  if (roles && roles.length > 0 && !roles.includes(session.role)) {
    throw new ApiError(403, "You do not have permission to perform this action.");
  }
  return session;
}

export async function readJson<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "Invalid request body.");
  }
}

export function parsePage(url: URL, defaultLimit = 9, maxLimit = 60) {
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(url.searchParams.get("limit") || defaultLimit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
