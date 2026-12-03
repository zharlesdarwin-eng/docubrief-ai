import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";
import { createClient } from "@/lib/supabase/server";
import { checkAndIncrementDailyUsage } from "@/lib/supabase/admin";
import { chatRequestSchema } from "@/lib/validators/document";
import {
  NO_SOURCES_FOUND_MESSAGE,
  retrieveGroundedContext,
} from "@/lib/ai/retrieval";
import {
  buildLocalDemoAnswer,
  hasSupabasePublicEnv,
} from "@/lib/demo/localDemo";
import type { ChatMessage, CitationItem } from "@/types/database";

function getChatModel() {
  const provider = process.env.AI_PROVIDER ?? "openai";

  if (provider === "google") {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      throw new Error("GOOGLE_GENERATIVE_AI_API_KEY ontbreekt op de server.");
    }
    return google("gemini-2.5-flash");
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY ontbreekt op de server.");
  }
  return openai("gpt-4o-mini");
}

function encodeCitationsHeader(citations: CitationItem[]): string {
  return Buffer.from(JSON.stringify(citations), "utf-8").toString("base64");
}

function buildAutoSessionTitle(question: string): string {
  const cleaned = question.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 55) {
    return cleaned;
  }
  const truncated = cleaned.slice(0, 55);
  const lastSpace = truncated.lastIndexOf(" ");
  const base = lastSpace > 20 ? truncated.slice(0, lastSpace) : truncated;
  return `${base}...`;
}

export async function POST(request: Request) {
  if (!hasSupabasePublicEnv()) {
    const cookieStore = await cookies();
    const isLocalDemo = cookieStore.get("docubrief_local_demo")?.value === "1";
    if (!isLocalDemo) {
      return NextResponse.json(
        { error: "Je moet ingelogd zijn om vragen te stellen." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      message?: string;
    };
    const question =
      typeof body.message === "string" ? body.message.trim() : "";
    if (!question) {
      return NextResponse.json(
        { error: "Stel eerst een vraag." },
        { status: 400 }
      );
    }

    const demo = buildLocalDemoAnswer(question);
    return new Response(demo.text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-DocuBrief-Citations": encodeCitationsHeader(demo.citations),
      },
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Je moet ingelogd zijn om vragen te stellen." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Ongeldig JSON-verzoek." },
      { status: 400 }
    );
  }

  const parsed = chatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstError ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { sessionId, message, documentIds } = parsed.data;

  // Verifieer dat de chat-sessie bestaat en van de ingelogde gebruiker is
  const { data: sessionRow, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("id, title")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (sessionError || !sessionRow) {
    return NextResponse.json(
      { error: "Chat-sessie niet gevonden of geen toegang." },
      { status: 404 }
    );
  }

  // Controleer en verhoog daglimiet (max 25 vragen per gebruiker per dag)
  try {
    const usage = await checkAndIncrementDailyUsage(user.id);
    if (!usage.allowed) {
      return NextResponse.json(
        {
          error: `Je hebt je dagelijkse limiet van ${usage.limit} vragen bereikt. Probeer het morgen opnieuw.`,
        },
        { status: 429 }
      );
    }
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : "Fout bij controleren van het dagelijkse gebruikslimiet.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  // Haal recente gespreksgeschiedenis op voor context (optioneel vóór opslaan nieuwe vraag)
  const { data: historyData } = await supabase
    .from("chat_messages")
    .select("role, content")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true })
    .limit(10);

  const historyMessages = ((historyData ?? []) as Pick<
    ChatMessage,
    "role" | "content"
  >[]).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));

  // Sla gebruikersbericht op in chat_messages
  const { error: insertUserMsgError } = await supabase
    .from("chat_messages")
    .insert({
      session_id: sessionId,
      user_id: user.id,
      role: "user",
      content: message,
      citations_json: [],
    });

  if (insertUserMsgError) {
    return NextResponse.json(
      { error: "Kon gebruikersbericht niet opslaan." },
      { status: 500 }
    );
  }

  // Werk standaard sessietitel automatisch bij na de eerste vraag (0 extra LLM-kosten)
  if (
    historyMessages.length === 0 &&
    sessionRow.title === "Nieuwe intake-analyse"
  ) {
    await supabase
      .from("chat_sessions")
      .update({ title: buildAutoSessionTitle(message) })
      .eq("id", sessionId)
      .eq("user_id", user.id);
  }

  try {
    const retrieval = await retrieveGroundedContext(supabase, message, {
      documentIds,
    });

    // Geen relevante chunks: geef direct een vast, hallucinatie-vrij antwoord terug
    if (!retrieval.hasContext) {
      const fallbackText = retrieval.fallbackMessage ?? NO_SOURCES_FOUND_MESSAGE;

      await supabase.from("chat_messages").insert({
        session_id: sessionId,
        user_id: user.id,
        role: "assistant",
        content: fallbackText,
        citations_json: [],
      });

      return new Response(fallbackText, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-DocuBrief-Citations": encodeCitationsHeader([]),
        },
      });
    }

    const result = streamText({
      model: getChatModel(),
      system: retrieval.systemPrompt,
      messages: [
        ...historyMessages,
        {
          role: "user",
          content: message,
        },
      ],
      temperature: 0.1,
      async onFinish({ text }) {
        const finalText = text.trim() || NO_SOURCES_FOUND_MESSAGE;
        await supabase.from("chat_messages").insert({
          session_id: sessionId,
          user_id: user.id,
          role: "assistant",
          content: finalText,
          citations_json: retrieval.citations,
        });
      },
    });

    return result.toTextStreamResponse({
      headers: {
        "X-DocuBrief-Citations": encodeCitationsHeader(retrieval.citations),
      },
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Er is een fout opgetreden bij het genereren van het antwoord.";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
