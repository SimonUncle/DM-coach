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
