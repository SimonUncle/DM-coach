# DM Coach MVP Design

## 한줄 정의

카톡/DM 답장을 3초 안에 '보내기 좋은 문장'으로 만들어주고,
대화 리스크/톤/경계설정을 점수와 카드로 보여주는 커뮤니케이션 코치.

단순 답장 생성기가 아니라, 관계/권력/리스크까지 리포트로 보여주는 코치.

---

## 기술 스택

- **Frontend**: Next.js 15 (App Router) + Tailwind CSS
- **Backend**: Next.js API Routes (풀스택, 배포 1개)
- **DB/Auth**: Supabase (PostgreSQL + Auth + Row Level Security)
- **Auth 방식**: Google OAuth + Kakao OAuth
- **LLM**: Gemini Flash (1순위) → OpenRouter Free (fallback)
- **캐시**: Supabase 테이블 (24h TTL, SHA256 해시)
- **배포**: Vercel
- **UI**: 모바일 퍼스트, 데스크톱 대응

---

## 프로젝트 구조

```
app/
  layout.tsx              → 루트 레이아웃 (Tailwind, 폰트, 메타)
  page.tsx                → 홈 (입력 폼)
  result/page.tsx         → 결과 (답장 3개 + 리포트 카드)

app/api/
  generate/route.ts       → POST: 답장 생성 (핵심 API)
  save-reply/route.ts     → POST: 내 말투 저장
  auth/callback/route.ts  → OAuth 콜백 처리

lib/
  llm/
    gemini.ts             → Gemini Flash 호출
    openrouter.ts         → OpenRouter fallback 호출
    router.ts             → 1순위 → 2순위 라우팅 로직
    prompt.ts             → 프롬프트 템플릿
  cache/
    index.ts              → 해시 생성 + 캐시 조회/저장
  rules/
    validate.ts           → 길이제한, 욕설필터
    classify.ts           → 관계/톤 분류 보조
  supabase/
    client.ts             → Supabase 브라우저/서버 클라이언트
    middleware.ts         → Auth 미들웨어
  rate-limit/
    index.ts              → localStorage + IP 혼합 제한

components/
  InputForm.tsx           → 홈 입력 폼
  ReplyCard.tsx           → 답장 카드 (복사 버튼 포함)
  ReportCard.tsx          → 리포트 카드 (4점수 + 전략 + 금기어)
  AuthButton.tsx          → 로그인/로그아웃 버튼

types/
  index.ts                → 공통 타입 정의

middleware.ts             → Next.js 미들웨어 (Auth 세션 체크)
```

---

## DB 스키마

### profiles
```sql
id          UUID  PK  (auth.users.id 참조)
email       TEXT
nickname    TEXT
provider    TEXT      -- 'google' | 'kakao'
plan        TEXT      -- 'free'
created_at  TIMESTAMPTZ
```

### usage_logs (Rate Limiting)
```sql
id          UUID  PK
user_id     UUID  FK → profiles (nullable, 비로그인은 NULL)
ip_address  TEXT
used_at     DATE      -- 날짜 기준 카운트
created_at  TIMESTAMPTZ
```

비로그인: ip_address 기준 하루 1회 / 로그인: user_id 기준 하루 3회

### cache (24h TTL)
```sql
id          UUID  PK
input_hash  TEXT  UNIQUE  -- SHA256(메시지+관계+톤+의도)
response    JSONB         -- { replies, report, analysis }
created_at  TIMESTAMPTZ
expires_at  TIMESTAMPTZ   -- created_at + 24h
```

### saved_replies (내 말투 저장)
```sql
id          UUID  PK
user_id     UUID  FK → profiles
message     TEXT      -- 원본 상대 메시지
reply       TEXT      -- 선택한 답장
relation    TEXT      -- 'work' | 'romance' | 'family'
tone        TEXT      -- 'soft' | 'firm' | 'humor' | 'professional'
created_at  TIMESTAMPTZ
```

### RLS 정책
- profiles: 본인만 읽기/수정
- usage_logs: 서버(service_role)에서만 INSERT
- cache: 서버(service_role)에서만 읽기/쓰기
- saved_replies: 본인만 읽기/쓰기

---

## API 설계

### POST /api/generate

**Request:**
```json
{
  "message": "오늘까지 가능?",
  "intention": "오늘은 어렵고 내일 오전까지 가능",
  "relation": "work",
  "tone": "professional"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "analysis": {
      "power_dynamic": "상사가 은근히 압박하는 상황",
      "emotion_temp": "표면 중립, 실제 답답함/재촉",
      "hidden_intent": "빨리 끝내라는 암묵적 압박"
    },
    "replies": [
      { "label": "안전한 선택", "text": "..." },
      { "label": "의도 전달", "text": "..." },
      { "label": "관계 발전", "text": "..." }
    ],
    "report": {
      "clarity": 85,
      "warmth": 72,
      "boundary": 90,
      "risk": 25,
      "strategy": "가능 범위를 먼저 확정하고, 대안을 제시하세요",
      "forbidden": ["안돼요", "못해요", "바빠요"],
      "red_flags": [],
      "hidden_intent": "상사는 진행 상황 불안 → 중간 보고로 안심시키기"
    }
  }
}
```

**처리 흐름:**
1. 입력 검증 (message: 1~500자, intention: 0~200자, 욕설필터)
2. Rate Limit 체크 (localStorage 클라이언트 + IP 서버 이중)
3. 캐시 조회 (SHA256 해시)
4. LLM 호출 (Gemini Flash → OpenRouter fallback, 각 10초 타임아웃)
5. 결과 캐시 저장 + usage_logs 기록
6. 응답 반환

### POST /api/save-reply

```json
// Request
{ "replyText": "...", "relation": "work", "tone": "professional", "originalMessage": "..." }

// Response
{ "success": true, "data": { "id": "uuid" } }
```

---

## LLM 프롬프트

### 시스템 프롬프트
```
너는 한국 직장/연애/가족 관계에 특화된 커뮤니케이션 코치야.

## 분석 프레임워크
1. 권력 관계 파악: 메시지에서 화자의 위치와 압박/요구의 강도 분석
2. 감정 온도 측정: 상대 메시지의 감정 상태 파악
3. 숨은 의도 해석: 표면적 메시지 뒤의 실제 원하는 것 추론
4. 레드 플래그 감지: 가스라이팅, 감정 조종, 이중 구속 등 유해 패턴 체크

## 답장 생성 원칙
- 답장 1: 가장 안전한 선택 (리스크 최소)
- 답장 2: 사용자 의도를 가장 잘 전달하는 선택
- 답장 3: 관계를 한 단계 발전시키는 선택
- 한국어 존댓말/반말 맥락을 자연스럽게 반영
- 카톡 대화체 (짧고, 자연스럽고, 이모지 적절히)

## 리포트 분석 기준
- Clarity: 내 요구/입장이 오해 없이 전달되는가
- Warmth: 상대 감정을 자극하지 않으면서 공감을 보이는가
- Boundary: 내 한계/조건을 분명히 설정했는가
- Risk: 이 답장이 갈등을 확대할 가능성 (낮을수록 좋음)
- 전략: 이 상황에서 취해야 할 커뮤니케이션 방향
- 금기어: 한국 문화/관계에서 이 상황에 쓰면 역효과나는 표현
- 숨은 의도: 상대가 진짜 원하는 것

반드시 아래 JSON 형식으로만 응답해.
```

### 모델 라우팅
- 1순위: Gemini Flash (`gemini-2.0-flash`, 무료 티어)
- 2순위: OpenRouter Free (한국어 지원 모델)
- 각 10초 타임아웃, 총 20초 이내

---

## Rate Limiting

| 유저 타입 | 일일 제한 | 식별 방법 |
|-----------|-----------|-----------|
| 비로그인 | 1회/일 | localStorage(클라이언트) + IP(서버) |
| 로그인(무료) | 3회/일 | user_id (DB) |
| (향후 유료) | 30회/일 | user_id + plan 체크 |

### 이중 방어
1. 클라이언트: localStorage에 사용 횟수 + 날짜 저장
2. 서버: usage_logs 테이블에서 IP 또는 user_id로 카운트
3. 둘 다 통과해야 사용 가능

---

## UI 화면 (모바일 퍼스트)

### 홈 화면
- textarea: 상대 메시지 붙여넣기 (필수)
- textarea: 내가 하고 싶은 말 (선택)
- 드롭다운: 관계 (직장/연애/가족)
- 드롭다운: 톤 (부드럽게/단호/유머/프로페셔널)
- 버튼: "답장 만들기"
- 하단: 남은 횟수 표시 + 로그인 유도

### 결과 화면
- 상황 분석 카드: 권력관계, 감정온도, 숨은의도
- 답장 3개 카드: 라벨(안전/의도전달/관계발전) + 본문 + 복사/저장 버튼
- 리포트 카드: 4개 점수 바 + 한줄 전략 + 금기어 + 레드플래그(있을 시)
- 하단: "다시 만들기" 버튼

### UX 결정
- 복사 버튼: 클릭 즉시 클립보드 복사 + "복사됨!" 피드백
- 저장 버튼: 로그인 시 DB 저장, 비로그인 시 로그인 유도 모달
- 로딩: 스켈레톤 UI + "분석 중..." 텍스트
- 에러: 토스트 메시지

---

## 사용자 시나리오

### A. 직장 (주력 니치)
상사 "오늘까지 가능?" → 프로페셔널하게 거절/조정
재방문 트리거: 직장은 이런 상황 반복 → 매일/주간 반복 사용

### B. 연애/썸
상대 "됐어 알아서 해" → 감정 완화/화해 답장
리포트: risk 높으면 "추가 질문 제안" 자동 생성

### C. 가족/시댁
가족 갑자기 일정 요구 → 정중한 경계설정
경계설정 문장 + 대안 제시형 답장

---

## MVP 범위 명확화

### 포함
- 답장 3개 생성 (라벨링 + 상황 분석)
- 리포트 카드 (4점수 + 전략 + 금기어 + 레드플래그 + 숨은의도)
- Google + Kakao OAuth
- Rate Limiting (비로그인 1/일, 로그인 3/일)
- 캐시 24h TTL
- 내 말투 저장 (선택한 답장만 DB 저장)
- 모바일 퍼스트 반응형 UI

### 제외 (v2)
- 저장된 말투를 프롬프트에 반영
- 히스토리 기반 코칭
- 유료 플랜
- 다국어 지원
