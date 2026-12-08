
const PAYSTACK_API = "https://api.paystack.co";
const PAYSTACK_TIMEOUT_MS = 15_000;

const ALLOWED_CALLBACK_PATHS = new Set([
  "/checkout/verify",
  "/data-bundles/verify",
]);

type InitializePaymentInput = {
  email: string;
  amount: number;
  reference: string;
  callbackUrl: string;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getSecretKey(): string {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (
    !secretKey ||
    !secretKey.startsWith("sk_")
  ) {
    throw new Error("Paystack secret key is missing or invalid.");
  }

  return secretKey;
}

function isValidPaymentReference(reference: string): boolean {
  return /^(?:SF|SFD)-[a-f0-9]{24}$/i.test(reference);
}

function validateAuthorizationUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048) {
    throw new Error("Invalid Paystack authorization URL.");
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "checkout.paystack.com" ||
      url.username ||
      url.password
    ) {
      throw new Error("Invalid Paystack authorization URL.");
    }

    return url.toString();
  } catch {
    throw new Error("Invalid Paystack authorization URL.");
  }
}

function validateCallbackUrl(value: string): string {
  try {
    const url = new URL(value);
    const isProduction = process.env.NODE_ENV === "production";

    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !["http:", "https:"].includes(url.protocol) ||
      (isProduction && url.protocol !== "https:") ||
      !ALLOWED_CALLBACK_PATHS.has(url.pathname)
    ) {
      throw new Error("Invalid callback URL.");
    }

    if (
      !isProduction &&
      url.protocol === "http:" &&
      !["localhost", "127.0.0.1", "::1"].includes(url.hostname)
    ) {
      throw new Error("Invalid development callback URL.");
    }

    return url.toString();
  } catch {
    throw new Error("Invalid payment callback URL.");
  }
}

async function readPaystackResponse(
  response: Response
): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("Paystack returned an invalid response.");
  }
}

export async function initializePaystackPayment({
  email,
  amount,
  reference,
  callbackUrl,
}: InitializePaymentInput) {
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Invalid payment email address.");
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Payment amount must be a positive safe integer.");
  }

  if (
    typeof reference !== "string" ||
    !isValidPaymentReference(reference)
  ) {
    throw new Error("Invalid payment reference.");
  }

  const validatedCallbackUrl = validateCallbackUrl(callbackUrl);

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
        callback_url: validatedCallbackUrl,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
    }
  );

  const result = await readPaystackResponse(response);

  if (
    !response.ok ||
    !isRecord(result) ||
    result.status !== true ||
    !isRecord(result.data)
  ) {
    throw new Error("Paystack payment initialization failed.");
  }

  const authorizationUrl = validateAuthorizationUrl(
    result.data.authorization_url
  );

  if (
    typeof result.data.reference !== "string" ||
    result.data.reference !== reference ||
    typeof result.data.access_code !== "string" ||
    !result.data.access_code
  ) {
    throw new Error("Paystack returned invalid payment details.");
  }

  return {
    authorization_url: authorizationUrl,
    access_code: result.data.access_code,
    reference: result.data.reference,
  };
}

export async function verifyPaystackPayment(
  reference: string
): Promise<PaystackTransaction> {
  if (
    typeof reference !== "string" ||
    !isValidPaymentReference(reference)
  ) {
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
      signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
    }
  );

  const result = await readPaystackResponse(response);

  if (
    !response.ok ||
    !isRecord(result) ||
    result.status !== true ||
    !isRecord(result.data)
  ) {
    throw new Error("Paystack transaction verification failed.");
  }

  const data = result.data;

  if (
    typeof data.id !== "number" ||
    !Number.isSafeInteger(data.id) ||
    data.id <= 0 ||
    typeof data.status !== "string" ||
    typeof data.reference !== "string" ||
    data.reference !== reference ||
    typeof data.amount !== "number" ||
    !Number.isSafeInteger(data.amount) ||
    data.amount <= 0 ||
    typeof data.currency !== "string" ||
    (data.paid_at !== undefined &&
      data.paid_at !== null &&
      typeof data.paid_at !== "string") ||
    (data.gateway_response !== undefined &&
      data.gateway_response !== null &&
      typeof data.gateway_response !== "string")
  ) {
    throw new Error("Paystack returned invalid transaction details.");
  }

  return {
    id: data.id,
    status: data.status,
    reference: data.reference,
    amount: data.amount,
    currency: data.currency,
    ...(typeof data.gateway_response === "string"
      ? { gateway_response: data.gateway_response }
      : {}),
    ...(typeof data.paid_at === "string"
      ? { paid_at: data.paid_at }
      : {}),
  };
}
