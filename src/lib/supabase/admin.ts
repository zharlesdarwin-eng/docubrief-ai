import { createClient } from "@supabase/supabase-js";

export const DEFAULT_DAILY_CHAT_LIMIT = Number(
  process.env.DAILY_CHAT_LIMIT ?? "25"
);

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY zijn vereist op de server."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export interface DailyUsageCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
}

/**
 * Controleert en verhoogt het dagelijkse aantal chatvragen voor een gebruiker.
 */
export async function checkAndIncrementDailyUsage(
  userId: string,
  limit: number = DEFAULT_DAILY_CHAT_LIMIT
): Promise<DailyUsageCheckResult> {
  const admin = createAdminClient();

  const { data, error } = await admin.rpc("increment_daily_usage", {
    p_user_id: userId,
    p_limit: limit,
  });

  if (error) {
    throw new Error(`Kon daglimiet niet bijwerken: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { allowed: boolean; used: number; daily_limit: number }
    | undefined;

  if (!row) {
    throw new Error("Onverwacht leeg antwoord bij controleren van daglimiet.");
  }

  return {
    allowed: row.allowed,
    used: row.used,
    limit: row.daily_limit,
  };
}
