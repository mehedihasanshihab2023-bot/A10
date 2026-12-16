import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentSuccessView } from "@/components/payment/result-views";

export const metadata: Metadata = {
  title: "Payment Successful",
  robots: { index: false, follow: false },
};

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <div className="skeleton mx-auto h-72 max-w-3xl rounded-3xl" />
        </div>
      }
    >
      <PaymentSuccessView />
    </Suspense>
  );
}
