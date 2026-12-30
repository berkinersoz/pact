import { z } from 'zod';

export const schema = z.object({});

/** Cron only (service-role key; see index.ts). Rebuilt with settle-up. */
export async function handler(_at: Date) {
  return { checked: 0, failed: 0 };
}
