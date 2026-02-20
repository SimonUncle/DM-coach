// types/index.ts

// 관계 타입
export type Relation = "work" | "romance" | "family";

// 톤 타입
export type Tone = "soft" | "firm" | "humor" | "professional";

// 답장 생성 요청
export interface GenerateRequest {
  message: string; // 상대 메시지 (1~500자)
  intention?: string; // 내 의도 (0~200자)
  relation: Relation;
  tone: Tone;
}

// 상황 분석
export interface Analysis {
  power_dynamic: string; // 권력 관계
  emotion_temp: string; // 감정 온도
  hidden_intent: string; // 숨은 의도
}

// 답장
export interface Reply {
  label: string; // "안전한 선택" | "의도 전달" | "관계 발전"
  text: string;
}

// 리포트 카드
export interface Report {
  clarity: number; // 0-100
  warmth: number;
  boundary: number;
  risk: number;
  strategy: string; // 한줄 전략
  forbidden: string[]; // 금기어
  red_flags: string[]; // 레드 플래그 (없으면 빈 배열)
  hidden_intent: string; // 상대 숨은 의도 해석
}

// LLM 응답 (파싱 전)
export interface LLMResponse {
  analysis: Analysis;
  replies: Reply[];
  report: Report;
}

// API 응답 래퍼
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// 생성 결과
export interface GenerateResult {
  analysis: Analysis;
  replies: Reply[];
  report: Report;
}

// 저장 요청
export interface SaveReplyRequest {
  replyText: string;
  relation: Relation;
  tone: Tone;
  originalMessage: string;
}

// 관계/톤 라벨 맵 (UI 표시용)
export const RELATION_LABELS: Record<Relation, string> = {
  work: "직장",
  romance: "연애/썸",
  family: "가족",
};

export const TONE_LABELS: Record<Tone, string> = {
  soft: "부드럽게",
  firm: "단호하게",
  humor: "유머",
  professional: "프로페셔널",
};
