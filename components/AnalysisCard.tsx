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
