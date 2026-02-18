# DM Coach MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a communication coach web app that generates 3 reply options + analysis report card from a pasted message, with rate limiting and caching.

**Architecture:** Fullstack Next.js 15 (App Router) with Supabase for DB/Auth. LLM calls routed through Gemini Flash with OpenRouter fallback. 2-stage processing: local rules first, then LLM. Responses cached 24h by input hash.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, Supabase (Auth + PostgreSQL), Gemini Flash API, OpenRouter API

---

## Task 1: Next.js 프로젝트 초기화

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `next.config.ts`, `postcss.config.mjs`
- Create: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`
- Create: `.env.local.example`

**Step 1: Next.js 프로젝트 생성**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --turbopack --yes
```
Expected: Next.js 15 프로젝트 파일들이 현재 디렉토리에 생성됨

**Step 2: .env.local.example 생성**

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Gemini
GEMINI_API_KEY=your_gemini_api_key

# OpenRouter (fallback)
OPENROUTER_API_KEY=your_openrouter_api_key
```

**Step 3: app/layout.tsx 수정 — 한국어 lang + 메타데이터**

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DM Coach - 뭐라고 답하지?",
  description: "카톡/DM 답장을 3초 안에 보내기 좋은 문장으로 만들어주는 커뮤니케이션 코치",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className={`${inter.className} bg-gray-50 min-h-screen`}>
        <main className="max-w-md mx-auto px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
```

**Step 4: 개발 서버 실행 확인**

Run: `npm run dev`
Expected: http://localhost:3000 접속 가능

**Step 5: Commit**

```bash
git add -A && git commit -m "feat: initialize Next.js 15 project with Tailwind CSS"
```

---

## Task 2: TypeScript 타입 정의

**Files:**
- Create: `types/index.ts`

**Step 1: 공통 타입 작성**

```typescript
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
```

**Step 2: Commit**

```bash
git add types/index.ts && git commit -m "feat: add TypeScript type definitions"
```

---

## Task 3: Supabase 클라이언트 + DB 스키마

**Files:**
- Create: `lib/supabase/client.ts`
- Create: `lib/supabase/server.ts`
- Create: `lib/supabase/schema.sql`

**Step 1: Supabase 패키지 설치**

Run:
```bash
npm install @supabase/supabase-js @supabase/ssr
```

**Step 2: 브라우저 클라이언트 작성**

```typescript
// lib/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

**Step 3: 서버 클라이언트 작성**

```typescript
// lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    }
  );
}

// service_role용 (캐시, rate limit 등 서버 전용)
import { createClient } from "@supabase/supabase-js";

export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
```

**Step 4: DB 스키마 SQL 작성**

```sql
-- lib/supabase/schema.sql
-- Supabase 대시보드 SQL Editor에서 실행

-- 1. profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nickname text,
  provider text check (provider in ('google', 'kakao')),
  plan text default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz default now()
);

alter table profiles enable row level security;
create policy "Users can read own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- Auth 가입 시 자동 프로필 생성
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_app_meta_data->>'provider', 'email')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. usage_logs (rate limiting)
create table if not exists usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  ip_address text not null,
  used_at date default current_date,
  created_at timestamptz default now()
);

alter table usage_logs enable row level security;
-- 서버(service_role)에서만 접근

-- 3. cache (24h TTL)
create table if not exists cache (
  id uuid primary key default gen_random_uuid(),
  input_hash text unique not null,
  response jsonb not null,
  created_at timestamptz default now(),
  expires_at timestamptz default (now() + interval '24 hours')
);

alter table cache enable row level security;
-- 서버(service_role)에서만 접근

-- 만료 캐시 자동 삭제 (Supabase cron 또는 조회 시 필터)
create index idx_cache_expires_at on cache(expires_at);
create index idx_cache_input_hash on cache(input_hash);

-- 4. saved_replies
create table if not exists saved_replies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  message text not null,
  reply text not null,
  relation text not null check (relation in ('work', 'romance', 'family')),
  tone text not null check (tone in ('soft', 'firm', 'humor', 'professional')),
  created_at timestamptz default now()
);

alter table saved_replies enable row level security;
create policy "Users can read own replies" on saved_replies for select using (auth.uid() = user_id);
create policy "Users can insert own replies" on saved_replies for insert with check (auth.uid() = user_id);
create policy "Users can delete own replies" on saved_replies for delete using (auth.uid() = user_id);
```

**Step 5: Commit**

```bash
git add lib/supabase/ && git commit -m "feat: add Supabase client setup and DB schema"
```

---

## Task 4: 입력 검증 (로컬 규칙)

**Files:**
- Create: `lib/rules/validate.ts`
- Create: `lib/rules/__tests__/validate.test.ts`

**Step 1: 테스트 프레임워크 설치**

Run:
```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom
```

`vitest.config.ts`:
```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
```

`package.json`에 스크립트 추가:
```json
"scripts": {
  "test": "vitest run",
  "test:watch": "vitest"
}
```

**Step 2: 실패하는 테스트 작성**

```typescript
// lib/rules/__tests__/validate.test.ts
import { describe, it, expect } from "vitest";
import { validateInput } from "../validate";

describe("validateInput", () => {
  it("유효한 입력을 통과시킨다", () => {
    const result = validateInput({
      message: "오늘까지 가능?",
      relation: "work",
      tone: "professional",
    });
    expect(result.valid).toBe(true);
  });

  it("빈 메시지를 거부한다", () => {
    const result = validateInput({
      message: "",
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("메시지");
  });

  it("500자 초과 메시지를 거부한다", () => {
    const result = validateInput({
      message: "가".repeat(501),
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("500");
  });

  it("200자 초과 의도를 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      intention: "가".repeat(201),
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("200");
  });

  it("잘못된 relation을 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      relation: "invalid" as any,
      tone: "soft",
    });
    expect(result.valid).toBe(false);
  });

  it("잘못된 tone을 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      relation: "work",
      tone: "invalid" as any,
    });
    expect(result.valid).toBe(false);
  });
});
```

**Step 3: 테스트 실행 → 실패 확인**

Run: `npx vitest run lib/rules/__tests__/validate.test.ts`
Expected: FAIL — `validateInput` 함수 없음

**Step 4: 구현**

```typescript
// lib/rules/validate.ts
import type { GenerateRequest, Relation, Tone } from "@/types";

const VALID_RELATIONS: Relation[] = ["work", "romance", "family"];
const VALID_TONES: Tone[] = ["soft", "firm", "humor", "professional"];

interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateInput(input: Partial<GenerateRequest>): ValidationResult {
  // 메시지 필수
  if (!input.message || input.message.trim().length === 0) {
    return { valid: false, error: "메시지를 입력해주세요." };
  }

  // 메시지 길이
  if (input.message.length > 500) {
    return { valid: false, error: "메시지는 500자 이내로 입력해주세요." };
  }

  // 의도 길이
  if (input.intention && input.intention.length > 200) {
    return { valid: false, error: "의도는 200자 이내로 입력해주세요." };
  }

  // 관계 유효성
  if (!input.relation || !VALID_RELATIONS.includes(input.relation)) {
    return { valid: false, error: "올바른 관계를 선택해주세요." };
  }

  // 톤 유효성
  if (!input.tone || !VALID_TONES.includes(input.tone)) {
    return { valid: false, error: "올바른 톤을 선택해주세요." };
  }

  return { valid: true };
}
```

**Step 5: 테스트 실행 → 통과 확인**

Run: `npx vitest run lib/rules/__tests__/validate.test.ts`
Expected: 모든 테스트 PASS

**Step 6: Commit**

```bash
git add lib/rules/ vitest.config.ts && git commit -m "feat: add input validation with tests"
```

---

## Task 5: 캐시 레이어

**Files:**
- Create: `lib/cache/index.ts`
- Create: `lib/cache/__tests__/hash.test.ts`

**Step 1: 해시 테스트 작성**

```typescript
// lib/cache/__tests__/hash.test.ts
import { describe, it, expect } from "vitest";
import { generateInputHash } from "../index";

describe("generateInputHash", () => {
  it("같은 입력에 같은 해시를 생성한다", () => {
    const hash1 = generateInputHash("메시지", "work", "soft", "의도");
    const hash2 = generateInputHash("메시지", "work", "soft", "의도");
    expect(hash1).toBe(hash2);
  });

  it("다른 입력에 다른 해시를 생성한다", () => {
    const hash1 = generateInputHash("메시지1", "work", "soft");
    const hash2 = generateInputHash("메시지2", "work", "soft");
    expect(hash1).not.toBe(hash2);
  });

  it("intention 없어도 동작한다", () => {
    const hash = generateInputHash("메시지", "work", "soft");
    expect(hash).toBeTruthy();
    expect(typeof hash).toBe("string");
  });
});
```

**Step 2: 테스트 실행 → 실패 확인**

Run: `npx vitest run lib/cache/__tests__/hash.test.ts`
Expected: FAIL

**Step 3: 구현**

```typescript
// lib/cache/index.ts
import crypto from "crypto";
import { createServiceClient } from "@/lib/supabase/server";
import type { GenerateResult } from "@/types";

export function generateInputHash(
  message: string,
  relation: string,
  tone: string,
  intention?: string
): string {
  const input = `${message}|${relation}|${tone}|${intention || ""}`;
  return crypto.createHash("sha256").update(input).digest("hex");
}

export async function getCachedResult(inputHash: string): Promise<GenerateResult | null> {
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

export async function setCachedResult(inputHash: string, result: GenerateResult): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from("cache").upsert({
    input_hash: inputHash,
    response: result,
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
}
```

**Step 4: 테스트 실행 → 통과 확인**

Run: `npx vitest run lib/cache/__tests__/hash.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/cache/ && git commit -m "feat: add cache layer with SHA256 hashing"
```

---

## Task 6: Rate Limiting

**Files:**
- Create: `lib/rate-limit/index.ts`

**Step 1: 구현**

```typescript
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
    // 로그인 사용자: user_id 기준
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
    // 비로그인: IP 기준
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
```

**Step 2: Commit**

```bash
git add lib/rate-limit/ && git commit -m "feat: add rate limiting with IP + user_id"
```

---

## Task 7: LLM 호출 (Gemini + OpenRouter + 라우팅)

**Files:**
- Create: `lib/llm/prompt.ts`
- Create: `lib/llm/gemini.ts`
- Create: `lib/llm/openrouter.ts`
- Create: `lib/llm/router.ts`

**Step 1: 프롬프트 템플릿**

```typescript
// lib/llm/prompt.ts
import type { Relation, Tone } from "@/types";
import { RELATION_LABELS, TONE_LABELS } from "@/types";

const SYSTEM_PROMPT = `너는 한국 직장/연애/가족 관계에 특화된 커뮤니케이션 코치야.

## 분석 프레임워크
1. 권력 관계 파악: 메시지에서 화자의 위치(상사/동료/부하, 연인/썸, 부모/시부모 등)와 압박/요구의 강도를 분석해.
2. 감정 온도 측정: 상대 메시지의 감정 상태(화남/실망/불안/무관심/조종 등)를 파악해.
3. 숨은 의도 해석: 표면적 메시지 뒤의 실제 원하는 것이 뭔지 추론해.
4. 레드 플래그 감지: 가스라이팅, 감정 조종, 이중 구속(double bind) 등 유해 패턴이 있는지 체크해.

## 답장 생성 원칙
- 답장 1(안전한 선택): 가장 리스크가 낮은 답장
- 답장 2(의도 전달): 사용자 의도를 가장 잘 전달하는 답장
- 답장 3(관계 발전): 관계를 한 단계 발전시키는 답장
- 한국어 존댓말/반말 맥락을 자연스럽게 반영해
- 카톡 대화체로 써 (짧고, 자연스럽고, 이모지 적절히)

## 리포트 분석 기준
- clarity(0-100): 내 요구/입장이 상대에게 오해 없이 전달되는가
- warmth(0-100): 상대 감정을 자극하지 않으면서 공감을 보이는가
- boundary(0-100): 내 한계/조건을 분명히 설정했는가
- risk(0-100): 이 답장이 갈등을 확대할 가능성 (낮을수록 좋음)
- strategy: 이 상황에서 사용자가 취해야 할 커뮤니케이션 방향 (한 문장)
- forbidden: 한국 문화/관계에서 이 상황에 쓰면 역효과나는 표현들 (배열)
- red_flags: 상대 메시지에서 감지된 유해 패턴 (없으면 빈 배열)
- hidden_intent: 상대가 진짜 원하는 것 (한 문장)

반드시 아래 JSON 형식으로만 응답해. 다른 텍스트 없이 JSON만 출력해.`;

export function buildPrompt(
  message: string,
  relation: Relation,
  tone: Tone,
  intention?: string
): { system: string; user: string } {
  const user = `[상대 메시지]: "${message}"
[관계]: ${RELATION_LABELS[relation]}
[톤]: ${TONE_LABELS[tone]}
[내 의도]: "${intention || "자연스러운 응대"}"

위 분석 프레임워크에 따라 상황을 분석하고, 답장 3개 + 리포트를 아래 JSON으로 응답해:
{
  "analysis": {
    "power_dynamic": "...",
    "emotion_temp": "...",
    "hidden_intent": "..."
  },
  "replies": [
    { "label": "안전한 선택", "text": "..." },
    { "label": "의도 전달", "text": "..." },
    { "label": "관계 발전", "text": "..." }
  ],
  "report": {
    "clarity": 0-100,
    "warmth": 0-100,
    "boundary": 0-100,
    "risk": 0-100,
    "strategy": "...",
    "forbidden": ["...", "..."],
    "red_flags": [],
    "hidden_intent": "..."
  }
}`;

  return { system: SYSTEM_PROMPT, user };
}
```

**Step 2: Gemini Flash 호출**

```typescript
// lib/llm/gemini.ts
import type { LLMResponse } from "@/types";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

export async function callGemini(system: string, user: string): Promise<LLMResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{ parts: [{ text: user }] }],
      generationConfig: {
        response_mime_type: "application/json",
        temperature: 0.7,
      },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned empty response");

  return JSON.parse(text) as LLMResponse;
}
```

**Step 3: OpenRouter fallback**

```typescript
// lib/llm/openrouter.ts
import type { LLMResponse } from "@/types";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

export async function callOpenRouter(system: string, user: string): Promise<LLMResponse> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY not set");

  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.0-flash-exp:free",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.7,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenRouter returned empty response");

  return JSON.parse(text) as LLMResponse;
}
```

**Step 4: 라우터 (1순위 → 2순위)**

```typescript
// lib/llm/router.ts
import { callGemini } from "./gemini";
import { callOpenRouter } from "./openrouter";
import type { LLMResponse } from "@/types";

export async function callLLM(system: string, user: string): Promise<LLMResponse> {
  // 1순위: Gemini Flash
  try {
    return await callGemini(system, user);
  } catch (geminiError) {
    console.warn("Gemini failed, trying OpenRouter:", geminiError);
  }

  // 2순위: OpenRouter
  try {
    return await callOpenRouter(system, user);
  } catch (openRouterError) {
    console.error("OpenRouter also failed:", openRouterError);
    throw new Error("모든 AI 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
  }
}
```

**Step 5: Commit**

```bash
git add lib/llm/ && git commit -m "feat: add LLM layer with Gemini Flash + OpenRouter fallback"
```

---

## Task 8: 핵심 API — POST /api/generate

**Files:**
- Create: `app/api/generate/route.ts`

**Step 1: API 라우트 구현**

```typescript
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
      // 캐시 히트여도 사용량 기록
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
```

**Step 2: Commit**

```bash
git add app/api/generate/ && git commit -m "feat: add /api/generate endpoint"
```

---

## Task 9: 저장 API — POST /api/save-reply

**Files:**
- Create: `app/api/save-reply/route.ts`

**Step 1: 구현**

```typescript
// app/api/save-reply/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ApiResponse, SaveReplyRequest } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: "로그인이 필요합니다." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as SaveReplyRequest;

    const { data, error } = await supabase
      .from("saved_replies")
      .insert({
        user_id: user.id,
        message: body.originalMessage,
        reply: body.replyText,
        relation: body.relation,
        tone: body.tone,
      })
      .select("id")
      .single();

    if (error) throw error;

    return NextResponse.json<ApiResponse<{ id: string }>>({
      success: true,
      data: { id: data.id },
    });
  } catch (error) {
    console.error("Save reply error:", error);
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: "저장에 실패했습니다." },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add app/api/save-reply/ && git commit -m "feat: add /api/save-reply endpoint"
```

---

## Task 10: Auth 설정 (Google + Kakao OAuth)

**Files:**
- Create: `app/api/auth/callback/route.ts`
- Modify: `middleware.ts`
- Create: `app/login/page.tsx`

**Step 1: OAuth 콜백 라우트**

```typescript
// app/api/auth/callback/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(origin);
}
```

**Step 2: Next.js 미들웨어 (Auth 세션 갱신)**

```typescript
// middleware.ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Auth 세션 갱신 (중요: getUser로 토큰 검증)
  await supabase.auth.getUser();

  return supabaseResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
```

**Step 3: 로그인 페이지**

```tsx
// app/login/page.tsx
"use client";

import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const supabase = createClient();

  const handleLogin = async (provider: "google" | "kakao") => {
    await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback`,
      },
    });
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
      <h1 className="text-2xl font-bold">로그인</h1>
      <p className="text-gray-500 text-center">
        로그인하면 하루 3회까지 사용할 수 있어요
      </p>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button
          onClick={() => handleLogin("google")}
          className="w-full py-3 px-4 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition"
        >
          Google로 로그인
        </button>
        <button
          onClick={() => handleLogin("kakao")}
          className="w-full py-3 px-4 bg-[#FEE500] text-[#191919] rounded-lg font-medium hover:bg-[#FDD800] transition"
        >
          카카오로 로그인
        </button>
      </div>
    </div>
  );
}
```

**Step 4: Commit**

```bash
git add app/api/auth/ app/login/ middleware.ts && git commit -m "feat: add Google + Kakao OAuth with Supabase"
```

---

## Task 11: 홈 화면 (입력 폼)

**Files:**
- Create: `components/InputForm.tsx`
- Modify: `app/page.tsx`

**Step 1: InputForm 컴포넌트**

```tsx
// components/InputForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Relation, Tone } from "@/types";
import { RELATION_LABELS, TONE_LABELS } from "@/types";

export default function InputForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [intention, setIntention] = useState("");
  const [relation, setRelation] = useState<Relation>("work");
  const [tone, setTone] = useState<Tone>("professional");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, intention: intention || undefined, relation, tone }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error || "오류가 발생했어요.");
        return;
      }

      // 결과를 sessionStorage에 저장하고 결과 페이지로 이동
      sessionStorage.setItem("dm-coach-result", JSON.stringify(data.data));
      sessionStorage.setItem("dm-coach-input", JSON.stringify({ message, relation, tone }));
      router.push("/result");
    } catch {
      setError("네트워크 오류가 발생했어요. 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* 상대 메시지 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          상대가 보낸 메시지
        </label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="상대방의 메시지를 붙여넣기 해주세요..."
          className="w-full h-32 p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          maxLength={500}
          required
        />
        <p className="text-xs text-gray-400 text-right mt-1">{message.length}/500</p>
      </div>

      {/* 내 의도 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          내가 하고 싶은 말 <span className="text-gray-400">(선택)</span>
        </label>
        <textarea
          value={intention}
          onChange={(e) => setIntention(e.target.value)}
          placeholder="예: 오늘은 어렵고 내일 오전까지 가능"
          className="w-full h-20 p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          maxLength={200}
        />
      </div>

      {/* 관계 + 톤 */}
      <div className="flex gap-3">
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700 mb-1">관계</label>
          <select
            value={relation}
            onChange={(e) => setRelation(e.target.value as Relation)}
            className="w-full p-3 border border-gray-300 rounded-lg bg-white"
          >
            {Object.entries(RELATION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700 mb-1">톤</label>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as Tone)}
            className="w-full p-3 border border-gray-300 rounded-lg bg-white"
          >
            {Object.entries(TONE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 에러 */}
      {error && (
        <p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{error}</p>
      )}

      {/* 제출 */}
      <button
        type="submit"
        disabled={loading || !message.trim()}
        className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
      >
        {loading ? "분석 중..." : "답장 만들기 →"}
      </button>
    </form>
  );
}
```

**Step 2: 홈 페이지**

```tsx
// app/page.tsx
import InputForm from "@/components/InputForm";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">DM Coach</h1>
        <p className="text-gray-500 mt-1">뭐라고 답하지?</p>
      </div>
      <InputForm />
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add components/InputForm.tsx app/page.tsx && git commit -m "feat: add home page with input form"
```

---

## Task 12: 결과 화면 (답장 + 리포트)

**Files:**
- Create: `components/ReplyCard.tsx`
- Create: `components/ReportCard.tsx`
- Create: `components/AnalysisCard.tsx`
- Create: `app/result/page.tsx`

**Step 1: ReplyCard 컴포넌트**

```tsx
// components/ReplyCard.tsx
"use client";

import { useState } from "react";
import type { Reply } from "@/types";

const LABEL_ICONS: Record<string, string> = {
  "안전한 선택": "🛡",
  "의도 전달": "🎯",
  "관계 발전": "🚀",
};

interface Props {
  reply: Reply;
  onSave?: (text: string) => void;
}

export default function ReplyCard({ reply, onSave }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(reply.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white">
      <p className="text-sm font-medium text-gray-500 mb-2">
        {LABEL_ICONS[reply.label] || ""} {reply.label}
      </p>
      <p className="text-gray-900 leading-relaxed mb-3">{reply.text}</p>
      <div className="flex gap-2">
        <button
          onClick={handleCopy}
          className="flex-1 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          {copied ? "복사됨!" : "복사"}
        </button>
        {onSave && (
          <button
            onClick={() => onSave(reply.text)}
            className="flex-1 py-2 text-sm border border-blue-300 text-blue-600 rounded-lg hover:bg-blue-50 transition"
          >
            저장
          </button>
        )}
      </div>
    </div>
  );
}
```

**Step 2: ReportCard 컴포넌트**

```tsx
// components/ReportCard.tsx
import type { Report } from "@/types";

interface Props {
  report: Report;
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const getColor = (label: string, score: number) => {
    if (label === "Risk") return score > 50 ? "bg-red-500" : "bg-green-500";
    return score > 70 ? "bg-green-500" : score > 40 ? "bg-yellow-500" : "bg-red-500";
  };

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-gray-600 w-20">{label}</span>
      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${getColor(label, score)}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-sm font-bold text-gray-700 w-8 text-right">{score}</span>
    </div>
  );
}

export default function ReportCard({ report }: Props) {
  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white">
      <h3 className="font-bold text-gray-800 mb-3">📋 리포트 카드</h3>

      <div className="flex flex-col gap-2 mb-4">
        <ScoreBar label="Clarity" score={report.clarity} />
        <ScoreBar label="Warmth" score={report.warmth} />
        <ScoreBar label="Boundary" score={report.boundary} />
        <ScoreBar label="Risk" score={report.risk} />
      </div>

      <div className="border-t pt-3 space-y-2">
        <p className="text-sm">
          <span className="font-medium">💡 전략:</span>{" "}
          <span className="text-gray-700">{report.strategy}</span>
        </p>
        {report.forbidden.length > 0 && (
          <p className="text-sm">
            <span className="font-medium">🚫 금기어:</span>{" "}
            <span className="text-red-600">{report.forbidden.join(" / ")}</span>
          </p>
        )}
        {report.red_flags.length > 0 && (
          <p className="text-sm">
            <span className="font-medium">⚠️ 레드 플래그:</span>{" "}
            <span className="text-red-600">{report.red_flags.join(", ")}</span>
          </p>
        )}
        <p className="text-sm">
          <span className="font-medium">🔍 숨은 의도:</span>{" "}
          <span className="text-gray-700">{report.hidden_intent}</span>
        </p>
      </div>
    </div>
  );
}
```

**Step 3: AnalysisCard 컴포넌트**

```tsx
// components/AnalysisCard.tsx
import type { Analysis } from "@/types";

interface Props {
  analysis: Analysis;
}

export default function AnalysisCard({ analysis }: Props) {
  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-blue-50">
      <h3 className="font-bold text-gray-800 mb-2">📊 상황 분석</h3>
      <div className="space-y-1 text-sm text-gray-700">
        <p><span className="font-medium">권력 관계:</span> {analysis.power_dynamic}</p>
        <p><span className="font-medium">감정 온도:</span> {analysis.emotion_temp}</p>
        <p><span className="font-medium">숨은 의도:</span> {analysis.hidden_intent}</p>
      </div>
    </div>
  );
}
```

**Step 4: 결과 페이지**

```tsx
// app/result/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ReplyCard from "@/components/ReplyCard";
import ReportCard from "@/components/ReportCard";
import AnalysisCard from "@/components/AnalysisCard";
import type { GenerateResult } from "@/types";

export default function ResultPage() {
  const router = useRouter();
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [input, setInput] = useState<{ message: string; relation: string; tone: string } | null>(null);

  useEffect(() => {
    const storedResult = sessionStorage.getItem("dm-coach-result");
    const storedInput = sessionStorage.getItem("dm-coach-input");
    if (!storedResult) {
      router.push("/");
      return;
    }
    setResult(JSON.parse(storedResult));
    if (storedInput) setInput(JSON.parse(storedInput));
  }, [router]);

  const handleSave = async (replyText: string) => {
    if (!input) return;
    try {
      const res = await fetch("/api/save-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          replyText,
          relation: input.relation,
          tone: input.tone,
          originalMessage: input.message,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("저장되었어요!");
      } else {
        alert(data.error || "저장에 실패했어요.");
      }
    } catch {
      alert("저장에 실패했어요.");
    }
  };

  if (!result) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <p className="text-gray-400">로딩 중...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => router.push("/")}
        className="text-sm text-gray-500 hover:text-gray-700 self-start"
      >
        ← 돌아가기
      </button>

      <AnalysisCard analysis={result.analysis} />

      <div>
        <h2 className="font-bold text-gray-800 mb-3">💬 답장 옵션</h2>
        <div className="flex flex-col gap-3">
          {result.replies.map((reply, i) => (
            <ReplyCard key={i} reply={reply} onSave={handleSave} />
          ))}
        </div>
      </div>

      <ReportCard report={result.report} />

      <button
        onClick={() => router.push("/")}
        className="w-full py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
      >
        ← 다시 만들기
      </button>
    </div>
  );
}
```

**Step 5: Commit**

```bash
git add components/ app/result/ && git commit -m "feat: add result page with reply cards, report card, and analysis"
```

---

## Task 13: AuthButton 컴포넌트 + 남은 횟수 표시

**Files:**
- Create: `components/AuthButton.tsx`
- Modify: `app/page.tsx` (AuthButton 추가)

**Step 1: AuthButton**

```tsx
// components/AuthButton.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function AuthButton() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    router.refresh();
  };

  if (user) {
    return (
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>남은 횟수: 3회/일</span>
        <button onClick={handleLogout} className="text-gray-400 hover:text-gray-600">
          로그아웃
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between text-sm text-gray-500">
      <span>남은 횟수: 1회/일</span>
      <button
        onClick={() => router.push("/login")}
        className="text-blue-600 hover:text-blue-700 font-medium"
      >
        로그인하면 3회 →
      </button>
    </div>
  );
}
```

**Step 2: 홈 페이지에 AuthButton 추가**

```tsx
// app/page.tsx 수정
import InputForm from "@/components/InputForm";
import AuthButton from "@/components/AuthButton";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">DM Coach</h1>
        <p className="text-gray-500 mt-1">뭐라고 답하지?</p>
      </div>
      <InputForm />
      <AuthButton />
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add components/AuthButton.tsx app/page.tsx && git commit -m "feat: add auth button with remaining usage display"
```

---

## Task 14: E2E 수동 테스트 + 최종 점검

**Step 1: .env.local 설정**

실제 Supabase URL, API 키, Gemini API 키를 `.env.local`에 입력.

**Step 2: Supabase에 스키마 적용**

Supabase 대시보드 → SQL Editor → `lib/supabase/schema.sql` 내용 실행.

Supabase 대시보드 → Authentication → Providers → Google, Kakao 활성화.

**Step 3: 개발 서버 실행 + 테스트**

Run: `npm run dev`

체크리스트:
- [ ] 홈 화면 정상 렌더링
- [ ] 메시지 입력 + 관계/톤 선택 + "답장 만들기" 동작
- [ ] LLM 응답 → 결과 화면 정상 표시
- [ ] 복사 버튼 동작
- [ ] 비로그인 1회 제한 동작
- [ ] Google 로그인 동작
- [ ] 로그인 후 3회 제한 동작
- [ ] 저장 버튼 동작 (로그인 상태)
- [ ] 동일 입력 캐시 히트 확인

**Step 4: 최종 Commit**

```bash
git add -A && git commit -m "chore: final adjustments for MVP"
```

---

## Summary

| Task | 내용 | 예상 |
|------|------|------|
| 1 | Next.js 초기화 | 5분 |
| 2 | 타입 정의 | 3분 |
| 3 | Supabase 클라이언트 + 스키마 | 5분 |
| 4 | 입력 검증 (TDD) | 5분 |
| 5 | 캐시 레이어 (TDD) | 5분 |
| 6 | Rate Limiting | 3분 |
| 7 | LLM 호출 (Gemini + OpenRouter) | 5분 |
| 8 | /api/generate 엔드포인트 | 5분 |
| 9 | /api/save-reply 엔드포인트 | 3분 |
| 10 | Auth (Google + Kakao OAuth) | 5분 |
| 11 | 홈 화면 (입력 폼) | 5분 |
| 12 | 결과 화면 (답장 + 리포트) | 10분 |
| 13 | AuthButton + 남은 횟수 | 3분 |
| 14 | E2E 테스트 + 최종 점검 | 10분 |
