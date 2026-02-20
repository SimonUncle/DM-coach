import { callGemini } from "./gemini";
import { callOpenRouter } from "./openrouter";
import type { LLMResponse } from "@/types";

export async function callLLM(
  system: string,
  user: string
): Promise<LLMResponse> {
  // 1순위: Gemini Flash
  try {
    return await callGemini(system, user);
  } catch (geminiError) {
    console.warn("Gemini failed, trying OpenRouter:", geminiError);
  }

  // 2순위: OpenRouter (fallback)
  try {
    return await callOpenRouter(system, user);
  } catch (openRouterError) {
    console.error("OpenRouter also failed:", openRouterError);
    throw new Error(
      "모든 AI 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해주세요."
    );
  }
}
