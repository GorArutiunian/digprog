type PaddleEvent = { name?: string; data?: unknown };

type PaddleGlobal = {
  Environment: { set(environment: "sandbox" | "production"): void };
  Initialize(options: { token: string; eventCallback?: (event: PaddleEvent) => void }): void;
  Checkout: { open(options: Record<string, unknown>): void };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const TOKEN = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
let loading: Promise<PaddleGlobal> | null = null;
let listener: ((event: PaddleEvent) => void) | null = null;

export const paddleConfigured = () => Boolean(TOKEN);

/** Paddle.js may only be initialized once per page, so events are routed to the latest listener. */
function loadPaddle(): Promise<PaddleGlobal> {
  loading ??= new Promise<PaddleGlobal>((resolve, reject) => {
    if (!TOKEN) return reject(new Error("Payments are not configured."));
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => {
      const paddle = window.Paddle;
      if (!paddle) return reject(new Error("The payment form did not load."));
      if (import.meta.env.VITE_PADDLE_ENV === "sandbox") paddle.Environment.set("sandbox");
      paddle.Initialize({ token: TOKEN, eventCallback: (event) => listener?.(event) });
      resolve(paddle);
    };
    script.onerror = () => reject(new Error("The payment form could not load. Check your connection or ad blocker."));
    document.head.appendChild(script);
  }).catch((err: unknown) => {
    loading = null;
    throw err;
  });
  return loading;
}

/** Opens Paddle's checkout overlay. The account id travels with the order so the purchase lands on it. */
export async function openCheckout(options: {
  priceId: string;
  email: string;
  userId: string;
  successUrl: string;
  onEvent?: (event: PaddleEvent) => void;
}) {
  const paddle = await loadPaddle();
  listener = options.onEvent ?? null;
  paddle.Checkout.open({
    items: [{ priceId: options.priceId, quantity: 1 }],
    customer: { email: options.email },
    customData: { user_id: options.userId },
    settings: {
      displayMode: "overlay",
      theme: "light",
      allowLogout: false,
      successUrl: options.successUrl,
    },
  });
}
