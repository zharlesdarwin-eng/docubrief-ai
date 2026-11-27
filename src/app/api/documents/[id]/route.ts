import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const documentIdSchema = z.string().uuid("Ongeldig document-ID.");

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Niet geautoriseerd." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const parsedId = documentIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Ongeldig document-ID." },
      { status: 400 }
    );
  }

  const { error, count } = await supabase
    .from("documents")
    .delete({ count: "exact" })
    .eq("id", parsedId.data)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: `Verwijderen mislukt: ${error.message}` },
      { status: 500 }
    );
  }

  if (!count) {
    return NextResponse.json(
      { error: "Document niet gevonden." },
      { status: 404 }
    );
  }

  return NextResponse.json({ deletedId: parsedId.data }, { status: 200 });
}
