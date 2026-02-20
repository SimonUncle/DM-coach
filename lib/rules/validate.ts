// lib/rules/validate.ts
import type { GenerateRequest, Relation, Tone } from "@/types";

const VALID_RELATIONS: Relation[] = ["work", "romance", "family"];
const VALID_TONES: Tone[] = ["soft", "firm", "humor", "professional"];

interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateInput(
  input: Partial<GenerateRequest>
): ValidationResult {
  if (!input.message || input.message.trim().length === 0) {
    return { valid: false, error: "메시지를 입력해주세요." };
  }
  if (input.message.length > 500) {
    return { valid: false, error: "메시지는 500자 이내로 입력해주세요." };
  }
  if (input.intention && input.intention.length > 200) {
    return { valid: false, error: "의도는 200자 이내로 입력해주세요." };
  }
  if (!input.relation || !VALID_RELATIONS.includes(input.relation)) {
    return { valid: false, error: "올바른 관계를 선택해주세요." };
  }
  if (!input.tone || !VALID_TONES.includes(input.tone)) {
    return { valid: false, error: "올바른 톤을 선택해주세요." };
  }
  return { valid: true };
}
