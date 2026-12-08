import { initializePaddle, type Paddle } from '@paddle/paddle-js';

/**
 * Paddle checkout settings. These values are public by design (they ship in the page);
 * secrets (API key, webhook secret) live only in Supabase edge function secrets.
 * Sandbox by default; the live build sets the VITE_PADDLE_* variables.
 */
export const PADDLE = {
  environment: (import.meta.env.VITE_PADDLE_ENV || 'sandbox') as 'sandbox' | 'production',
  token: import.meta.env.VITE_PADDLE_CLIENT_TOKEN || 'test_2ee1913871792c62b6755a7019f',
  prices: {
    monthly: import.meta.env.VITE_PADDLE_PRICE_MONTHLY || 'pri_01m9ax5rhnfqjjywn16gcvpt3a',
    yearly: import.meta.env.VITE_PADDLE_PRICE_YEARLY || 'pri_01m9ax6w61b3zx6gz8jhr483hk',
  },
};

let loading: Promise<Paddle | undefined> | null = null;

/** Loads Paddle.js once, only when someone opens the pricing page. */
export function getPaddle(onCompleted?: () => void): Promise<Paddle | undefined> {
  loading ??= initializePaddle({
    environment: PADDLE.environment,
    token: PADDLE.token,
    eventCallback: event => { if (event.name === 'checkout.completed') onCompleted?.(); },
  });
  return loading;
}

export async function openCheckout(plan: 'monthly' | 'yearly', user: { id: string; email?: string }, onCompleted?: () => void) {
  const paddle = await getPaddle(onCompleted);
  if (!paddle) throw new Error('Checkout could not load. Check your connection and try again.');
  paddle.Checkout.open({
    items: [{ priceId: PADDLE.prices[plan], quantity: 1 }],
    ...(user.email ? { customer: { email: user.email } } : {}),
    // The webhook reads user_id to link the subscription to this Plinthwise account.
    customData: { user_id: user.id },
    settings: { displayMode: 'overlay', theme: 'light', allowLogout: false },
  });
}
