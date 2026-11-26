import React from "react";
import { StoreShell } from "@/components/StoreShell";
import { CheckoutClient } from "@/components/CheckoutClient";
import { getPaymentGatewayCapabilities } from "@/lib/payments";

export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  const paymentCapabilities = getPaymentGatewayCapabilities();

  return (
    <StoreShell>
      <CheckoutClient paymentCapabilities={paymentCapabilities} />
    </StoreShell>
  );
}
