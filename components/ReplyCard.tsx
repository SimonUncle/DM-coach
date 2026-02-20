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
