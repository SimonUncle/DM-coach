// app/api/generate/route.ts
import { NextRequest, NextResponse } from "next/server";
import { validateInput } from "@/lib/rules/validate";
import { generateInputHash, getCachedResult, setCachedResult } from "@/lib/cache";
import { checkRateLimit, recordUsage } from "@/lib/rate-limit";
import { buildPrompt } from "@/lib/llm/prompt";
import { callLLM } from "@/lib/llm/router";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { GenerateRequest, ApiResponse, GenerateResult } from "@/types";

export async function POST(request: NextRequest) {
  try {
    // 1. 입력 파싱 + 검증
    const body = (await request.json()) as GenerateRequest;
    const validation = validateInput(body);
    if (!validation.valid) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    // 2. 사용자 정보 확인
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || request.headers.get("x-real-ip")
      || "unknown";

    // 3. Rate Limit 체크
    const rateLimit = await checkRateLimit(ipAddress, user?.id);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: rateLimit.error },
        { status: 429 }
      );
    }

    // 4. 캐시 조회
    const inputHash = generateInputHash(body.message, body.relation, body.tone, body.intention);
    const cached = await getCachedResult(inputHash);
    if (cached) {
      await recordUsage(ipAddress, user?.id);
      return NextResponse.json<ApiResponse<GenerateResult>>({
        success: true,
        data: cached,
      });
    }

    // 5. LLM 호출
    const { system, user: userPrompt } = buildPrompt(
      body.message, body.relation, body.tone, body.intention
    );
    const llmResult = await callLLM(system, userPrompt);

    const result: GenerateResult = {
      analysis: llmResult.analysis,
      replies: llmResult.replies,
      report: llmResult.report,
    };

    // 6. 캐시 저장 + 사용량 기록
    await Promise.all([
      setCachedResult(inputHash, result),
      recordUsage(ipAddress, user?.id),
    ]);

    // 7. 응답
    return NextResponse.json<ApiResponse<GenerateResult>>({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Generate API error:", error);
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: "잠시 후 다시 시도해주세요." },
      { status: 500 }
    );
  }
}
