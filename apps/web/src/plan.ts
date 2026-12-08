import { useEffect, useState } from 'react';
import { supabase } from './sync';

export type Plan = {
  signedIn: boolean;
  pro: boolean;
  /** 'monthly' | 'yearly' when Pro. */
  interval?: string;
  status?: string;
  renewsAt?: string;
  cancelsAt?: string;
};

/** The signed-in user's plan, read from public.subscriptions (written only by the Paddle webhook). */
export function usePlan(refreshKey = 0): Plan | undefined {
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  useEffect(() => {
    let live = true;
    (async () => {
      if (!supabase) { if (live) setPlan({ signedIn: false, pro: false }); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (live) setPlan({ signedIn: false, pro: false }); return; }
      const { data } = await supabase.from('subscriptions')
        .select('status, billing_interval, current_period_end, cancel_at')
        .in('status', ['active', 'trialing', 'past_due'])
        .order('current_period_end', { ascending: false }).limit(1);
      const row = data?.[0] as { status: string; billing_interval: string | null; current_period_end: string | null; cancel_at: string | null } | undefined;
      if (live) setPlan({
        signedIn: true, pro: !!row, status: row?.status, interval: row?.billing_interval || undefined,
        renewsAt: row?.current_period_end || undefined, cancelsAt: row?.cancel_at || undefined,
      });
    })().catch(() => { if (live) setPlan({ signedIn: false, pro: false }); });
    return () => { live = false; };
  }, [refreshKey]);
  return plan;
}
