// app/api/save-reply/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ApiResponse, SaveReplyRequest } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: "로그인이 필요합니다." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as SaveReplyRequest;

    const { data, error } = await supabase
      .from("saved_replies")
      .insert({
        user_id: user.id,
        message: body.originalMessage,
        reply: body.replyText,
        relation: body.relation,
        tone: body.tone,
      })
      .select("id")
      .single();

    if (error) throw error;

    return NextResponse.json<ApiResponse<{ id: string }>>({
      success: true,
      data: { id: data.id },
    });
  } catch (error) {
    console.error("Save reply error:", error);
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: "저장에 실패했습니다." },
      { status: 500 }
    );
  }
}
