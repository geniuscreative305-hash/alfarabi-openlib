"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { deleteBlobIfManaged } from "@/lib/blob-server";
import { CACHE_TAGS } from "@/lib/queries";
import { getClientIp, logAudit, normalizeOptionalHttpsUrl } from "@/lib/security";
import { siteSettingsSchema } from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function saveSiteSettingsAction(
  input: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN"]);
    const parsed = siteSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Pengaturan situs belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const nextLogoUrl = normalizeOptionalHttpsUrl(d.logoUrl);
    const nextFaviconUrl = normalizeOptionalHttpsUrl(d.faviconUrl);

    const [previous] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);

    await db
      .insert(siteSettings)
      .values({
        id: 1,
        siteName: d.siteName,
        siteTagline: d.siteTagline,
        siteDescription: d.siteDescription,
        logoUrl: nextLogoUrl,
        faviconUrl: nextFaviconUrl,
        updatedBy: session.user.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: {
          siteName: d.siteName,
          siteTagline: d.siteTagline,
          siteDescription: d.siteDescription,
          logoUrl: nextLogoUrl,
          faviconUrl: nextFaviconUrl,
          updatedBy: session.user.id,
          updatedAt: new Date(),
        },
      });

    if (previous?.logoUrl && previous.logoUrl !== nextLogoUrl) {
      await deleteBlobIfManaged(previous.logoUrl);
    }
    if (previous?.faviconUrl && previous.faviconUrl !== nextFaviconUrl) {
      await deleteBlobIfManaged(previous.faviconUrl);
    }

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_UPDATE_SITE_SETTINGS",
      targetType: "site_settings",
      targetId: "1",
      metadata: {
        siteName: d.siteName,
        hasLogo: Boolean(nextLogoUrl),
        hasFavicon: Boolean(nextFaviconUrl),
      },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.siteSettings);
    revalidatePath("/", "layout");
    revalidatePath("/admin/settings");
    return {
      ok: true,
      message: "Pengaturan situs, logo web, dan favicon berhasil diperbarui.",
    };
  } catch (err) {
    console.error("[saveSiteSettingsAction] Error:", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menyimpan pengaturan situs.",
    };
  }
}

