import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentFailView } from "@/components/payment/result-views";

export const metadata: Metadata = {
  title: "Payment Failed",
  robots: { index: false, follow: false },
};

export default function PaymentFailPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <div className="skeleton mx-auto h-72 max-w-2xl rounded-3xl" />
        </div>
      }
    >
      <PaymentFailView />
    </Suspense>
  );
}
