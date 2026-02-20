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
