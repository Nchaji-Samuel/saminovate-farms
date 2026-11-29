const PAYSTACK_API = "https://api.paystack.co";

type InitializePaymentInput = {
  email: string;
  amount: number;
  reference: string;
  callbackUrl: string;
};

type PaystackInitializeResponse = {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
};

type PaystackTransaction = {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  gateway_response?: string;
  paid_at?: string;
};

type PaystackVerifyResponse = {
  status: boolean;
  message: string;
  data?: PaystackTransaction;
};

function getSecretKey(): string {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    throw new Error("PAYSTACK_SECRET_KEY is not configured.");
  }

  return secretKey;
}

export async function initializePaystackPayment({
  email,
  amount,
  reference,
  callbackUrl,
}: InitializePaymentInput) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Payment amount must be a positive safe integer.");
  }

  const response = await fetch(
    `${PAYSTACK_API}/transaction/initialize`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount,
        currency: "GHS",
        reference,
        callback_url: callbackUrl,
      }),
      cache: "no-store",
    }
  );

  const result =
    (await response.json().catch(() => null)) as
      | PaystackInitializeResponse
      | null;

  if (
    !response.ok ||
    !result?.status ||
    !result.data?.authorization_url ||
    !result.data.reference
  ) {
    throw new Error(
      result?.message || "Paystack payment initialization failed."
    );
  }

  return result.data;
}

export async function verifyPaystackPayment(reference: string) {
  if (!reference || reference.length > 100) {
    throw new Error("Invalid payment reference.");
  }

  const response = await fetch(
    `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
      },
      cache: "no-store",
    }
  );

  const result =
    (await response.json().catch(() => null)) as
      | PaystackVerifyResponse
      | null;

  if (!response.ok || !result?.status || !result.data) {
    throw new Error(
      result?.message || "Paystack transaction verification failed."
    );
  }

  return result.data;
}
