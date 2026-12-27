import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  authenticatePassword,
  createSessionToken,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const password = String(body?.password || "");
    const requiredRole = body?.requiredRole as string | undefined;

    const role = authenticatePassword(password);
    if (!role) {
      return NextResponse.json(
        { success: false, message: "Password salah. Silakan coba lagi." },
        { status: 401 }
      );
    }

    if (requiredRole === "bendahara" && role !== "bendahara") {
      return NextResponse.json(
        {
          success: false,
          message: "Password ini bukan akun khusus Bendahara.",
        },
        { status: 403 }
      );
    }

    const token = createSessionToken(role);
    const res = NextResponse.json({ success: true, role });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { success: false, message: "Permintaan tidak valid" },
      { status: 400 }
    );
  }
}
