const SANDBOX_BASE = "https://sandbox.sslcommerz.com";
const LIVE_BASE = "https://securepay.sslcommerz.com";

export function sslczEnabled(): boolean {
  return Boolean(process.env.SSLCZ_STORE_ID && process.env.SSLCZ_STORE_PASSWORD);
}

function baseUrl(): string {
  return process.env.SSLCZ_IS_LIVE === "true" ? LIVE_BASE : SANDBOX_BASE;
}

export type SslczInitInput = {
  amount: number;
  currency: string;
  tranId: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  customer: { name: string; email: string; phone?: string; address?: string; city?: string };
  productName: string;
  productCategory: string;
};

export async function initSslczPayment(input: SslczInitInput): Promise<{ GatewayPageURL: string; sessionkey?: string }> {
  const body = new URLSearchParams({
    store_id: process.env.SSLCZ_STORE_ID as string,
    store_passwd: process.env.SSLCZ_STORE_PASSWORD as string,
    total_amount: String(input.amount),
    currency: input.currency || "BDT",
    tran_id: input.tranId,
    success_url: input.successUrl,
    fail_url: input.failUrl,
    cancel_url: input.cancelUrl,
    cus_name: input.customer.name.slice(0, 100),
    cus_email: input.customer.email,
    cus_phone: input.customer.phone || "01700000000",
    cus_add1: input.customer.address || "Dhaka",
    cus_city: input.customer.city || "Dhaka",
    cus_country: "Bangladesh",
    shipping_method: "NO",
    product_name: input.productName.slice(0, 120),
    product_category: input.productCategory.slice(0, 60),
    product_profile: "general",
    num_of_item: "1",
  });

  const res = await fetch(`${baseUrl()}/gwprocess/v4/api.php`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  const data: any = await res.json();
  if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
    throw new Error(data?.failedreason || "SSLCommerz could not create a payment session.");
  }
  return data;
}

export async function validateSslczPayment(valId: string): Promise<any | null> {
  const params = new URLSearchParams({
    val_id: valId,
    store_id: process.env.SSLCZ_STORE_ID as string,
    store_passwd: process.env.SSLCZ_STORE_PASSWORD as string,
    format: "json",
  });
  const res = await fetch(`${baseUrl()}/validator/api/validationserverAPI.php?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data: any = await res.json();
  if (data?.status === "VALID" || data?.status === "VALIDATED") return data;
  return null;
}
