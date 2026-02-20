// lib/rate-limit/index.ts
import { createServiceClient } from "@/lib/supabase/server";

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  error?: string;
}

const LIMITS = {
  anonymous: 1,
  free: 3,
  pro: 30,
} as const;

export async function checkRateLimit(
  ipAddress: string,
  userId?: string,
  plan: string = "free"
): Promise<RateLimitResult> {
  const supabase = createServiceClient();
  const today = new Date().toISOString().split("T")[0];

  if (userId) {
    const limit = plan === "pro" ? LIMITS.pro : LIMITS.free;
    const { count } = await supabase
      .from("usage_logs")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("used_at", today);

    const used = count || 0;
    return {
      allowed: used < limit,
      remaining: Math.max(0, limit - used),
      error: used >= limit ? "오늘 사용 횟수를 초과했어요. 내일 다시 시도해주세요!" : undefined,
    };
  } else {
    const { count } = await supabase
      .from("usage_logs")
      .select("*", { count: "exact", head: true })
      .is("user_id", null)
      .eq("ip_address", ipAddress)
      .eq("used_at", today);

    const used = count || 0;
    return {
      allowed: used < LIMITS.anonymous,
      remaining: Math.max(0, LIMITS.anonymous - used),
      error: used >= LIMITS.anonymous
        ? "비로그인 사용은 하루 1회까지 가능해요. 로그인하면 3회까지 사용할 수 있어요!"
        : undefined,
    };
  }
}

export async function recordUsage(ipAddress: string, userId?: string): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from("usage_logs").insert({
    user_id: userId || null,
    ip_address: ipAddress,
  });
}
