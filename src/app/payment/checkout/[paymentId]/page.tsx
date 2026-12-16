import type { Metadata } from "next";
import { CheckoutView } from "@/components/payment/checkout-view";

export const metadata: Metadata = {
  title: "Secure Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  return <CheckoutView paymentId={paymentId} />;
}
