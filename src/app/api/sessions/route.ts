import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ChatSession } from "@/types/database";

const createSessionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Je moet ingelogd zijn om een sessie te starten." },
      { status: 401 }
    );
  }

  let title = "Nieuwe intake-analyse";
  try {
    const body = (await request.json()) as unknown;
    const parsed = createSessionSchema.safeParse(body);
    if (parsed.success && parsed.data.title) {
      title = parsed.data.title;
    }
  } catch {
    // Lege body is toegestaan; gebruikt standaardtitel.
  }

  const { data, error } = await supabase
    .from("chat_sessions")
    .insert({
      user_id: user.id,
      title,
    })
    .select("id, user_id, title, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Kon geen nieuwe chat-sessie aanmaken." },
      { status: 500 }
    );
  }

  return NextResponse.json({ session: data as ChatSession }, { status: 201 });
}
