# DM Coach

카톡/DM 답장을 **3초 안에 '보내기 좋은 문장'**으로 만들어주고,
대화 **리스크/톤/경계설정**을 점수와 카드로 보여주는 커뮤니케이션 코치.

> 단순 답장 생성기가 아니라, 관계/권력/리스크까지 리포트로 보여주는 코치.

## 주요 기능

- **답장 3개 생성** — 안전한 선택 / 의도 전달 / 관계 발전
- **상황 분석** — 권력 관계, 감정 온도, 숨은 의도 파악
- **리포트 카드** — Clarity · Warmth · Boundary · Risk 점수 + 한줄 전략 + 금기어 + 레드플래그
- **관계별 맞춤** — 직장(상사/동료) · 연애/썸 · 가족/시댁
- **톤 선택** — 부드럽게 · 단호하게 · 유머 · 프로페셔널

## 사용자 시나리오

| 상황 | 예시 |
|------|------|
| 직장 | 상사 "오늘까지 가능?" → 프로페셔널하게 거절/조정 |
| 연애 | "됐어 알아서 해" → 감정 완화/화해 답장 |
| 가족 | 갑자기 일정 요구 → 정중한 경계설정 |

## 기술 스택

| 영역 | 기술 |
|------|------|
| Frontend | Next.js 16 (App Router) + Tailwind CSS 4 |
| Backend | Next.js API Routes |
| DB / Auth | Supabase (PostgreSQL + Auth + RLS) |
| LLM | Gemini Flash (1순위) + OpenRouter (fallback) |
| 배포 | Vercel |

## 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

```bash
cp .env.local.example .env.local
```

`.env.local`에 아래 키를 입력:

| 변수 | 설명 |
|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key |
| `GEMINI_API_KEY` | Google Gemini API key |
| `OPENROUTER_API_KEY` | OpenRouter API key |

### 3. Supabase 설정

1. [Supabase](https://supabase.com) 프로젝트 생성
2. SQL Editor에서 `lib/supabase/schema.sql` 실행
3. Auth > Providers에서 Google + Kakao OAuth 활성화
4. Redirect URL: `http://localhost:3000/api/auth/callback`

### 4. 로컬 실행

```bash
npm run dev
```

`http://localhost:3000`에서 확인.

## 프로젝트 구조

```
app/
  page.tsx                → 홈 (입력 폼)
  result/page.tsx         → 결과 (답장 + 리포트)
  login/page.tsx          → 로그인
  api/
    generate/route.ts     → 답장 생성 API
    save-reply/route.ts   → 답장 저장 API
    auth/callback/route.ts → OAuth 콜백

lib/
  llm/                    → LLM 호출 (Gemini + OpenRouter fallback)
  cache/                  → 캐시 (SHA256 해시 + 24h TTL)
  rules/                  → 입력 검증 (길이제한, 욕설필터)
  rate-limit/             → 사용량 제한
  supabase/               → Supabase 클라이언트 + DB 스키마

components/
  InputForm.tsx           → 입력 폼
  ReplyCard.tsx           → 답장 카드 (복사/저장)
  ReportCard.tsx          → 리포트 카드 (점수 바 + 전략)
  AnalysisCard.tsx        → 상황 분석 카드
  AuthButton.tsx          → 로그인/잔여 횟수 표시
```

## 사용 제한

| 유저 타입 | 일일 제한 |
|-----------|-----------|
| 비로그인 | 1회 |
| 로그인 (무료) | 3회 |

## 스크립트

```bash
npm run dev        # 개발 서버
npm run build      # 프로덕션 빌드
npm run test       # 테스트 실행
npm run lint       # ESLint
```

## 라이선스

Private
