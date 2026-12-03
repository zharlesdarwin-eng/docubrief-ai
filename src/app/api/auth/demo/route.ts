import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const DEMO_EMAIL = "demo@docubrief.nl";

export async function POST() {
  const isProduction = process.env.NODE_ENV === "production";
  const isDemoEnabled = process.env.ENABLE_DEMO_LOGIN === "true";

  if (isProduction && !isDemoEnabled) {
    return NextResponse.json(
      { error: "Demo-login is uitgeschakeld in productie." },
      { status: 403 }
    );
  }

  const hasSupabaseAdmin =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!hasSupabaseAdmin) {
    if (isProduction) {
      return NextResponse.json(
        { error: "Supabase-configuratie ontbreekt op de server." },
        { status: 500 }
      );
    }
    const response = NextResponse.json(
      { ok: true, email: DEMO_EMAIL, mode: "local-demo" },
      { status: 200 }
    );
    response.cookies.set("docubrief_local_demo", "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  }

  try {
    const admin = createAdminClient();

    // Zorg dat de demo-gebruiker bestaat
    const { data: usersPage, error: listError } =
      await admin.auth.admin.listUsers({ page: 1, perPage: 200 });

    if (listError) {
      return NextResponse.json(
        { error: `Kon demo-gebruiker niet ophalen: ${listError.message}` },
        { status: 500 }
      );
    }

    const existingUser = usersPage.users.find(
      (u) => u.email?.toLowerCase() === DEMO_EMAIL
    );

    if (!existingUser) {
      const { error: createError } = await admin.auth.admin.createUser({
        email: DEMO_EMAIL,
        email_confirm: true,
        user_metadata: { full_name: "Demo Portfolio Gebruiker" },
      });

      if (createError) {
        return NextResponse.json(
          { error: `Kon demo-gebruiker niet aanmaken: ${createError.message}` },
          { status: 500 }
        );
      }
    }

    // Genereer een eenmalige magic-link token en verifieer direct server-side
    const { data: linkData, error: linkError } =
      await admin.auth.admin.generateLink({
        type: "magiclink",
        email: DEMO_EMAIL,
      });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
      return NextResponse.json(
        { error: "Kon geen demo-sessietoken genereren." },
        { status: 500 }
      );
    }

    const supabase = await createClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: "magiclink",
    });

    if (verifyError) {
      return NextResponse.json(
        { error: `Demo-login mislukt: ${verifyError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, email: DEMO_EMAIL }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Onbekende fout bij one-click demo login.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
