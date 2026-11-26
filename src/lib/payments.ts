import crypto from "crypto";

export type PaymentGatewayId = "COD" | "SSLCOMMERZ" | "BKASH" | "NAGAD";

export interface GatewayCapabilities {
  id: PaymentGatewayId;
  label: string;
  description: string;
  configured: boolean;
  missingEnvVars: string[];
}

export function getPaymentGatewayCapabilities(): GatewayCapabilities[] {
  const sslMissing = [
    !process.env.SSLCOMMERZ_STORE_ID && "SSLCOMMERZ_STORE_ID",
    !process.env.SSLCOMMERZ_STORE_PASSWORD && "SSLCOMMERZ_STORE_PASSWORD",
  ].filter(Boolean) as string[];

  const bkashMissing = [
    !process.env.BKASH_APP_KEY && "BKASH_APP_KEY",
    !process.env.BKASH_APP_SECRET && "BKASH_APP_SECRET",
    !process.env.BKASH_USERNAME && "BKASH_USERNAME",
    !process.env.BKASH_PASSWORD && "BKASH_PASSWORD",
  ].filter(Boolean) as string[];

  const nagadMissing = [
    !process.env.NAGAD_MERCHANT_ID && "NAGAD_MERCHANT_ID",
    !process.env.NAGAD_MERCHANT_NUMBER && "NAGAD_MERCHANT_NUMBER",
    !process.env.NAGAD_PUBLIC_KEY && "NAGAD_PUBLIC_KEY",
    !process.env.NAGAD_PRIVATE_KEY && "NAGAD_PRIVATE_KEY",
  ].filter(Boolean) as string[];

  return [
    {
      id: "COD",
      label: "Cash on Delivery (COD)",
      description: "Pay in cash upon delivery anywhere in Bangladesh.",
      configured: true,
      missingEnvVars: [],
    },
    {
      id: "SSLCOMMERZ",
      label: "SSLCommerz (Cards, Mobile Banking, Net Banking)",
      description: "Pay securely via Visa, Mastercard, bKash, Nagad & Rocket.",
      configured: sslMissing.length === 0,
      missingEnvVars: sslMissing,
    },
    {
      id: "BKASH",
      label: "bKash Tokenized Checkout",
      description: "Pay directly with your bKash wallet.",
      configured: bkashMissing.length === 0,
      missingEnvVars: bkashMissing,
    },
    {
      id: "NAGAD",
      label: "Nagad Online Payment",
      description: "Pay directly with your Nagad account.",
      configured: nagadMissing.length === 0,
      missingEnvVars: nagadMissing,
    },
  ];
}

export interface GatewayInitResult {
  ok: boolean;
  redirectUrl?: string;
  transactionId?: string;
  error?: string;
  raw?: unknown;
}

export async function initiateSSLCommerzPayment(params: {
  orderNumber: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  siteUrl: string;
}): Promise<GatewayInitResult> {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWORD;
  if (!storeId || !storePasswd) {
    return {
      ok: false,
      error: "SSLCommerz credentials are not configured on the server.",
    };
  }
  const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";
  const endpoint = isLive
    ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
    : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";

  const tranId = `XRJ-SSL-${params.orderNumber}-${crypto.randomBytes(3).toString("hex")}`;
  const body = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePasswd,
    total_amount: String(params.amount),
    currency: "BDT",
    tran_id: tranId,
    success_url: `${params.siteUrl}/api/payments/sslcommerz/callback?status=success&order=${params.orderNumber}`,
    fail_url: `${params.siteUrl}/api/payments/sslcommerz/callback?status=fail&order=${params.orderNumber}`,
    cancel_url: `${params.siteUrl}/api/payments/sslcommerz/callback?status=cancel&order=${params.orderNumber}`,
    ipn_url: `${params.siteUrl}/api/payments/sslcommerz/ipn`,
    shipping_method: "Courier",
    product_name: `XORJA Order ${params.orderNumber}`,
    product_category: "Retail",
    product_profile: "general",
    cus_name: params.customerName,
    cus_email: params.customerEmail || "customer@xorja.com",
    cus_add1: params.address,
    cus_city: params.city,
    cus_country: "Bangladesh",
    cus_phone: params.customerPhone,
    ship_name: params.customerName,
    ship_add1: params.address,
    ship_city: params.city,
    ship_country: "Bangladesh",
  });

  const res = await fetch(endpoint, {
    method: "POST",
    body,
  });
  const data = await res.json();
  if (data?.status === "SUCCESS" && data?.GatewayPageURL) {
    return {
      ok: true,
      redirectUrl: data.GatewayPageURL,
      transactionId: tranId,
      raw: data,
    };
  }
  return {
    ok: false,
    error: data?.failedreason || "Failed to initiate SSLCommerz session.",
    raw: data,
  };
}

export async function verifySSLCommerzTransaction(valId: string) {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWORD;
  if (!storeId || !storePasswd || !valId) {
    return { verified: false, error: "Missing SSLCommerz verification credentials or val_id." };
  }
  const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";
  const baseUrl = isLive
    ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
    : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php";
  const url = `${baseUrl}?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(
    storeId
  )}&store_passwd=${encodeURIComponent(storePasswd)}&format=json`;
  const res = await fetch(url);
  const data = await res.json();
  const valid = data?.status === "VALID" || data?.status === "VALIDATED";
  return { verified: valid, data };
}

export async function initiateBkashPayment(params: {
  orderNumber: string;
  amount: number;
  siteUrl: string;
}): Promise<GatewayInitResult> {
  const appKey = process.env.BKASH_APP_KEY;
  const appSecret = process.env.BKASH_APP_SECRET;
  const username = process.env.BKASH_USERNAME;
  const password = process.env.BKASH_PASSWORD;
  if (!appKey || !appSecret || !username || !password) {
    return {
      ok: false,
      error: "bKash merchant credentials are not configured on the server.",
    };
  }
  const baseUrl =
    process.env.BKASH_IS_LIVE === "true"
      ? "https://tokenized.pay.bka.sh/v1.2.0-beta"
      : "https://tokenized.sandbox.bka.sh/v1.2.0-beta";

  const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      username,
      password,
    },
    body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenData?.id_token) {
    return { ok: false, error: "bKash token grant failed.", raw: tokenData };
  }

  const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: tokenData.id_token,
      "X-APP-Key": appKey,
    },
    body: JSON.stringify({
      mode: "0011",
      payerReference: params.orderNumber,
      callbackURL: `${params.siteUrl}/api/payments/bkash/callback?order=${params.orderNumber}`,
      amount: String(params.amount),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: params.orderNumber,
    }),
  });
  const createData = await createRes.json();
  if (createData?.bkashURL && createData?.paymentID) {
    return {
      ok: true,
      redirectUrl: createData.bkashURL,
      transactionId: createData.paymentID,
      raw: createData,
    };
  }
  return {
    ok: false,
    error: createData?.statusMessage || "Failed to initiate bKash checkout.",
    raw: createData,
  };
}
