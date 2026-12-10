import { getMobileAuthSession, mobileError, mobileOk } from "@/lib/mobile-api";

export async function GET(request: Request) {
  try {
    const session = await getMobileAuthSession(request);
    if (!session) {
      return mobileError(
        "UNAUTHORIZED",
        "Sesi Anda tidak valid atau telah berakhir. Silakan masuk kembali.",
        { status: 401 }
      );
    }

    return mobileOk(
      {
        user: session.user,
        expiresAt: session.expiresAt.toISOString(),
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[GET /api/mobile/auth/me] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memeriksa status sesi Anda.", { status: 500 });
  }
}

