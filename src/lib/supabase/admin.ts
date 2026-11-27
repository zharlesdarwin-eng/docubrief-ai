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
  const today = new Date().toISOString().slice(0, 10);

  const { data: existing, error: selectError } = await admin
    .from("daily_usage")
    .select("request_count")
    .eq("user_id", userId)
    .eq("usage_date", today)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Kon daglimiet niet ophalen: ${selectError.message}`);
  }

  const currentCount = existing?.request_count ?? 0;

  if (currentCount >= limit) {
    return {
      allowed: false,
      used: currentCount,
      limit,
    };
  }

  const nextCount = currentCount + 1;

  const { error: upsertError } = await admin.from("daily_usage").upsert(
    {
      user_id: userId,
      usage_date: today,
      request_count: nextCount,
    },
    { onConflict: "user_id,usage_date" }
  );

  if (upsertError) {
    throw new Error(`Kon daglimiet niet bijwerken: ${upsertError.message}`);
  }

  return {
    allowed: true,
    used: nextCount,
    limit,
  };
}
