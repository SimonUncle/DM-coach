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
