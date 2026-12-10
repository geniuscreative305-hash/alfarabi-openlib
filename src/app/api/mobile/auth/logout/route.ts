import { getRequestIp, mobileError, mobileOk, revokeMobileSession } from "@/lib/mobile-api";
import { logAudit } from "@/lib/security";

export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request);
    const userId = await revokeMobileSession(request);
    if (userId) {
      await logAudit({
        actorId: userId,
        action: "AUTH_LOGOUT_MOBILE",
        targetType: "user",
        targetId: userId,
        metadata: { client: "mobile" },
        ipAddress: ip,
      });
    }

    return mobileOk({ loggedOut: true }, { noStore: true });
  } catch (err) {
    console.error("[POST /api/mobile/auth/logout] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memproses keluar akun.", { status: 500 });
  }
}

