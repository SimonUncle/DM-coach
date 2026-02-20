"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function AuthButton() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    router.refresh();
  };

  if (user) {
    return (
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>남은 횟수: 3회/일</span>
        <button onClick={handleLogout} className="text-gray-400 hover:text-gray-600">
          로그아웃
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between text-sm text-gray-500">
      <span>남은 횟수: 1회/일</span>
      <button
        onClick={() => router.push("/login")}
        className="text-blue-600 hover:text-blue-700 font-medium"
      >
        로그인하면 3회 →
      </button>
    </div>
  );
}
