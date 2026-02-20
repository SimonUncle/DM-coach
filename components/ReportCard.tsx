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
