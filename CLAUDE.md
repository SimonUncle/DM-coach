# DM Coach

## 한줄 정의
카톡/DM 답장을 3초 안에 '보내기 좋은 문장'으로 만들어주고,
대화 리스크/톤/경계설정을 점수와 카드로 보여주는 **커뮤니케이션 코치**.
단순 답장 생성기 ❌ → 관계/권력/리스크까지 리포트로 보여주는 코치 ⭕

## 기술 스택
- **Frontend**: Next.js 15 (App Router) + Tailwind CSS
- **Backend**: Next.js API Routes
- **DB/Auth**: Supabase (PostgreSQL + Auth + Row Level Security)
- **Auth**: Google OAuth + Kakao OAuth
- **LLM**: Gemini Flash (1순위), OpenRouter Free (fallback)
- **캐시**: Supabase 테이블 (24h TTL)
- **배포**: Vercel
- **UI**: 모바일 퍼스트

## 프로젝트 구조
```
app/                        → 페이지 (App Router)
  page.tsx                  → 홈 (입력 폼)
  result/page.tsx           → 결과 (답장 3개 + 리포트)
app/api/
  generate/route.ts         → 답장 생성 API
  save-reply/route.ts       → 내 말투 저장 API
  auth/callback/route.ts    → OAuth 콜백
lib/
  llm/                      → LLM 호출 (Gemini + OpenRouter fallback)
    gemini.ts               → Gemini Flash 호출
    openrouter.ts           → OpenRouter fallback
    router.ts               → 모델 라우팅 (1순위→2순위)
    prompt.ts               → 프롬프트 템플릿
  cache/                    → 캐시 로직 (해시 + 24h TTL)
  rules/                    → 로컬 규칙 (길이제한, 욕설필터, 분류)
  supabase/                 → Supabase 클라이언트
  rate-limit/               → Rate Limiting (localStorage + IP 혼합)
components/                 → 재사용 UI 컴포넌트
types/                      → TypeScript 타입 정의
```

## 핵심 기능
1. **답장 생성**: 관계(직장/연애/가족) + 톤(부드럽/단호/유머/프로) → 답장 3개
2. **상황 분석**: 권력관계, 감정온도, 숨은의도 파악
3. **리포트 카드**: Clarity / Warmth / Boundary / Risk 점수 + 한줄전략 + 금기어 + 레드플래그
4. **사용 제한**: 비로그인 1회/일, 로그인(무료) 3회/일
5. **캐시**: 동일 입력(메시지+관계+톤+의도) 24시간 재사용 → LLM 호출 최소화
6. **내 말투 저장**: 선택한 답장 패턴을 style_memory로 저장 (락인)

## 처리 아키텍처
```
[사용자 입력]
  → 1단계: 로컬 규칙 처리 (길이제한, 욕설필터, 관계/톤 분류) — 무료
  → 캐시 조회 (입력+관계+톤+의도 해시)
    → HIT: 캐시 결과 즉시 반환
    → MISS:
      → 2단계: LLM 호출 (답장 3개 생성 + 리포트 데이터 파싱)
      → 결과 캐시 저장 (24h TTL)
      → 응답 반환
```

## 모델 라우팅 전략
- **1순위**: Gemini Flash (무료/저가 + 빠름)
- **2순위**: OpenRouter Free 모델 (Gemini 장애 시 fallback)
- 한쪽 막혀도 앱이 완전 다운되지 않는 구조

## LLM 분석 프레임워크
1. **권력 관계 파악**: 화자 위치 + 압박/요구 강도
2. **감정 온도 측정**: 상대 감정 상태 파악
3. **숨은 의도 해석**: 표면 메시지 뒤 실제 의도
4. **레드 플래그 감지**: 가스라이팅, 감정 조종, 이중 구속 등

## 답장 라벨링
- 답장 1: 안전한 선택 (리스크 최소)
- 답장 2: 의도 전달 (사용자 목표 달성)
- 답장 3: 관계 발전 (한 단계 발전)

## 리포트 카드 항목 (MVP)
| 항목 | 설명 |
|------|------|
| Clarity | 내 요구가 명확한가? |
| Warmth | 상대 감정 자극이 적은가? |
| Boundary | 경계/조건이 분명한가? |
| Risk | 오해/갈등 가능성 |
| 한줄 전략 | 예: "가능 범위를 먼저 확정하고, 대안을 제시하세요" |
| 금기어 | 예: "안돼요/못해요/바빠요" |
| 숨은 의도 | 상대가 진짜 원하는 것 |
| 레드 플래그 | 가스라이팅/감정조종 경고 (있을 때만) |

## Rate Limiting
- 비로그인: localStorage(클라이언트) + IP(서버) 이중 방어, 하루 1회
- 로그인(무료): user_id 기반, 하루 3회
- (향후 유료): 하루 30회/무제한

## 사용자 시나리오 (3가지 핵심)
- **직장**: 상사 압박 → 프로페셔널하게 거절/조정 (주력 니치)
- **연애/썸**: 상대 삐짐 → 감정 완화/화해 답장
- **가족/시댁**: 일정 요구 → 정중한 경계설정

## MVP 화면 플로우
1. **홈**: textarea(상대 메시지) + optional(내 의도) + 드롭다운(관계/톤) + 버튼
2. **결과**: 상황 분석 + 답장 3개 카드(복사/저장) + 리포트 카드

## 코딩 컨벤션
- TypeScript strict mode
- 한국어 주석 OK, 변수/함수명은 영어
- 컴포넌트: PascalCase, 유틸: camelCase
- API 응답 형식: `{ success: boolean, data?: T, error?: string }`
- 불필요한 추상화 금지 — 단순하게 유지
