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
  ipnUrl?: string;
  customer: { name: string; email: string; phone?: string; address?: string; city?: string };
  productName: string;
  productCategory: string;
  valueA?: string;
  valueB?: string;
};

function cleanPhone(value?: string) {
  const digits = String(value || "").replace(/[^\d+]/g, "");
  return (digits || "01700000000").slice(0, 15);
}

/**
 * Creates an SSLCommerz hosted-checkout session (v4 API).
 * Every call must use a fresh, unique tran_id - reusing one makes SSLCommerz
 * reject or invalidate the checkout session.
 */
export async function initSslczPayment(
  input: SslczInitInput
): Promise<{ GatewayPageURL: string; sessionkey?: string }> {
  const amount = Number(input.amount).toFixed(2);
  const customerName = String(input.customer.name || "CareSync Patient").trim().slice(0, 50);
  const address = String(input.customer.address || "Dhaka").trim().slice(0, 100) || "Dhaka";
  const city = String(input.customer.city || "Dhaka").trim().slice(0, 50) || "Dhaka";

  const body = new URLSearchParams({
    store_id: process.env.SSLCZ_STORE_ID as string,
    store_passwd: process.env.SSLCZ_STORE_PASSWORD as string,
    total_amount: amount,
    currency: input.currency || "BDT",
    tran_id: input.tranId,
    success_url: input.successUrl,
    fail_url: input.failUrl,
    cancel_url: input.cancelUrl,
    cus_name: customerName,
    cus_email: input.customer.email,
    cus_phone: cleanPhone(input.customer.phone),
    cus_add1: address,
    cus_add2: address,
    cus_city: city,
    cus_state: city,
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    shipping_method: "NO",
    // SSLCommerz's hosted checkout expects the shipping block even when
    // shipping_method is "NO"; omitting it can make later checkout steps fail
    // with the gateway's generic "500 SERVER ERROR" page.
    ship_name: customerName,
    ship_add1: address,
    ship_add2: address,
    ship_city: city,
    ship_state: city,
    ship_postcode: "1000",
    ship_country: "Bangladesh",
    product_name: input.productName.slice(0, 250),
    product_category: input.productCategory.slice(0, 60),
    product_profile: "general",
    product_amount: amount,
    num_of_item: "1",
  });

  if (input.ipnUrl) body.set("ipn_url", input.ipnUrl);
  if (input.valueA) body.set("value_a", input.valueA.slice(0, 255));
  if (input.valueB) body.set("value_b", input.valueB.slice(0, 255));

  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("Could not reach SSLCommerz. Please check your connection and try again.");
  }

  const data: any = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(`SSLCommerz returned an invalid response (HTTP ${res.status}). Please try again.`);
  }
  if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
    throw new Error(data?.failedreason || "SSLCommerz could not create a payment session.");
  }
  return data;
}

/** Validates a transaction with SSLCommerz's Order Validation API. */
export async function validateSslczPayment(valId: string): Promise<any | null> {
  if (!valId) return null;
  const params = new URLSearchParams({
    val_id: valId,
    store_id: process.env.SSLCZ_STORE_ID as string,
    store_passwd: process.env.SSLCZ_STORE_PASSWORD as string,
    format: "json",
    v: "1",
  });

  try {
    const res = await fetch(`${baseUrl()}/validator/api/validationserverAPI.php?${params.toString()}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => null);
    const status = String(data?.status || "").toUpperCase();
    if (status === "VALID" || status === "VALIDATED") return data;
    return null;
  } catch {
    return null;
  }
}
