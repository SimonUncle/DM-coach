// lib/cache/index.ts
import crypto from "crypto";
import { createServiceClient } from "@/lib/supabase/server";
import type { GenerateResult } from "@/types";

/**
 * 입력값(메시지 + 관계 + 톤 + 의도)으로 SHA256 해시 생성
 * 캐시 키로 사용
 */
export function generateInputHash(
  message: string,
  relation: string,
  tone: string,
  intention?: string
): string {
  const input = `${message}|${relation}|${tone}|${intention || ""}`;
  return crypto.createHash("sha256").update(input).digest("hex");
}

/**
 * 캐시에서 결과 조회
 * 만료되지 않은 결과만 반환
 */
export async function getCachedResult(
  inputHash: string
): Promise<GenerateResult | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("cache")
    .select("response")
    .eq("input_hash", inputHash)
    .gt("expires_at", new Date().toISOString())
    .single();

  if (!data) return null;
  return data.response as GenerateResult;
}

/**
 * 캐시에 결과 저장
 * 24시간 TTL
 */
export async function setCachedResult(
  inputHash: string,
  result: GenerateResult
): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from("cache").upsert({
    input_hash: inputHash,
    response: result,
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
}
