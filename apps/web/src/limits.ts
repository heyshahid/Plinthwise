import { PADDLE } from './paddle';
import { usePlan } from './plan';

/** What the Free plan allows. Pro has no limits. */
export const FREE = { activeProjects: 3 };

/**
 * Free-plan limits switch on by themselves when the live Paddle checkout is switched on
 * (VITE_PADDLE_ENV=production). Until then nobody can buy Pro, so nothing is limited.
 */
export const LIMITS_ON = PADDLE.environment === 'production';

export function useLimits(refreshKey = 0) {
  const plan = usePlan(refreshKey);
  const limited = LIMITS_ON && !!plan && !plan.pro;
  return {
    plan,
    /** True while the plan is still loading, so buttons don't flash locked. */
    loading: LIMITS_ON && plan === undefined,
    limited,
    canAddProject: (activeCount: number) => !limited || activeCount < FREE.activeProjects,
    watermark: limited,
    clientLinks: !limited,
    excel: !limited,
  };
}
