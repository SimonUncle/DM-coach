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

      {error && (
        <p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{error}</p>
      )}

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
