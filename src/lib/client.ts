import { resolveClientApiUrl } from "./remote-mode";

export async function api<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  // In remote-backend mode app API calls are bridged through the local
  // /api/remote adapter; uploads and the adapter itself stay untouched.
  const target = resolveClientApiUrl(url);
  const res = await fetch(target, {
    cache: "no-store",
    ...options,
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const error: any = new Error(data?.error || "Something went wrong. Please try again.");
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data as T;
}
