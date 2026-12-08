"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import {
  banners,
  eResources,
  events,
  news,
  operationalHours,
} from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { deleteBlobIfManaged } from "@/lib/blob-server";
import { CACHE_TAGS } from "@/lib/queries";
import {
  getClientIp,
  logAudit,
  normalizeOptionalHttpsUrl,
  normalizeOptionalLinkUrl,
} from "@/lib/security";
import {
  bannerSchema,
  eResourceSchema,
  eventSchema,
  newsSchema,
  operationalHourSchema,
} from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function saveBannerAction(input: Record<string, unknown>): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = bannerSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data banner belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const payload = {
      title: d.title,
      subtitle: d.subtitle,
      imageUrl: normalizeOptionalHttpsUrl(d.imageUrl),
      linkUrl: normalizeOptionalLinkUrl(d.linkUrl),
      displayOrder: d.displayOrder,
      isActive: d.isActive,
    };

    let targetId = "";
    if (d.id) {
      const [prev] = await db
        .select({ imageUrl: banners.imageUrl })
        .from(banners)
        .where(eq(banners.id, d.id))
        .limit(1);
      await db.update(banners).set(payload).where(eq(banners.id, d.id));
      if (prev?.imageUrl && prev.imageUrl !== payload.imageUrl) {
        await deleteBlobIfManaged(prev.imageUrl);
      }
      targetId = String(d.id);
    } else {
      const [inserted] = await db.insert(banners).values(payload).returning({ id: banners.id });
      targetId = String(inserted.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: d.id ? "CMS_BANNER_UPDATE" : "CMS_BANNER_CREATE",
      targetType: "banner",
      targetId,
      metadata: { title: d.title },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.banners);
    revalidatePath("/");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Banner pengumuman berhasil disimpan." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menyimpan banner." };
  }
}

export async function deleteBannerAction(id: number): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const [prev] = await db
      .select({ imageUrl: banners.imageUrl })
      .from(banners)
      .where(eq(banners.id, id))
      .limit(1);
    await db.delete(banners).where(eq(banners.id, id));
    if (prev?.imageUrl) {
      await deleteBlobIfManaged(prev.imageUrl);
    }
    await logAudit({
      actorId: session.user.id,
      action: "CMS_BANNER_DELETE",
      targetType: "banner",
      targetId: String(id),
      ipAddress: await getClientIp(),
    });
    revalidateTag(CACHE_TAGS.banners);
    revalidatePath("/");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Banner dihapus." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menghapus banner." };
  }
}

export async function saveEventAction(input: Record<string, unknown>): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = eventSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data agenda kegiatan belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const eventDate = new Date(d.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      return { ok: false, message: "Format tanggal kegiatan tidak valid." };
    }

    const payload = {
      title: d.title,
      slug: d.slug,
      description: d.description,
      posterUrl: normalizeOptionalHttpsUrl(d.posterUrl),
      eventDate,
      location: d.location,
      status: d.status,
      registrationUrl: normalizeOptionalHttpsUrl(d.registrationUrl),
    };

    let targetId = "";
    if (d.id) {
      const [prev] = await db
        .select({ posterUrl: events.posterUrl })
        .from(events)
        .where(eq(events.id, d.id))
        .limit(1);
      await db.update(events).set(payload).where(eq(events.id, d.id));
      if (prev?.posterUrl && prev.posterUrl !== payload.posterUrl) {
        await deleteBlobIfManaged(prev.posterUrl);
      }
      targetId = String(d.id);
    } else {
      const [inserted] = await db.insert(events).values(payload).returning({ id: events.id });
      targetId = String(inserted.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: d.id ? "CMS_EVENT_UPDATE" : "CMS_EVENT_CREATE",
      targetType: "event",
      targetId,
      metadata: { title: d.title, status: d.status },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.events);
    revalidatePath("/");
    revalidatePath("/berita");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Agenda kegiatan berhasil disimpan." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menyimpan agenda." };
  }
}

export async function deleteEventAction(id: number): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const [prev] = await db
      .select({ posterUrl: events.posterUrl })
      .from(events)
      .where(eq(events.id, id))
      .limit(1);
    await db.delete(events).where(eq(events.id, id));
    if (prev?.posterUrl) {
      await deleteBlobIfManaged(prev.posterUrl);
    }
    await logAudit({
      actorId: session.user.id,
      action: "CMS_EVENT_DELETE",
      targetType: "event",
      targetId: String(id),
      ipAddress: await getClientIp(),
    });
    revalidateTag(CACHE_TAGS.events);
    revalidatePath("/");
    revalidatePath("/berita");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Agenda dihapus." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menghapus agenda." };
  }
}

export async function saveNewsAction(input: Record<string, unknown>): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = newsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data berita belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const payload = {
      title: d.title,
      slug: d.slug,
      excerpt: d.excerpt,
      content: d.content,
      imageUrl: normalizeOptionalHttpsUrl(d.imageUrl),
      isPublished: d.isPublished,
    };

    let targetId = "";
    if (d.id) {
      const [prev] = await db
        .select({ imageUrl: news.imageUrl })
        .from(news)
        .where(eq(news.id, d.id))
        .limit(1);
      await db.update(news).set(payload).where(eq(news.id, d.id));
      if (prev?.imageUrl && prev.imageUrl !== payload.imageUrl) {
        await deleteBlobIfManaged(prev.imageUrl);
      }
      targetId = String(d.id);
    } else {
      const [inserted] = await db
        .insert(news)
        .values({ ...payload, publishedAt: new Date() })
        .returning({ id: news.id });
      targetId = String(inserted.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: d.id ? "CMS_NEWS_UPDATE" : "CMS_NEWS_CREATE",
      targetType: "news",
      targetId,
      metadata: { title: d.title, slug: d.slug },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.news);
    revalidatePath("/");
    revalidatePath("/berita");
    revalidatePath(`/berita/${d.slug}`);
    revalidatePath("/admin/cms");
    return { ok: true, message: "Artikel berita berhasil disimpan." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menyimpan berita." };
  }
}

export async function deleteNewsAction(id: number): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const [prev] = await db
      .select({ imageUrl: news.imageUrl })
      .from(news)
      .where(eq(news.id, id))
      .limit(1);
    await db.delete(news).where(eq(news.id, id));
    if (prev?.imageUrl) {
      await deleteBlobIfManaged(prev.imageUrl);
    }
    await logAudit({
      actorId: session.user.id,
      action: "CMS_NEWS_DELETE",
      targetType: "news",
      targetId: String(id),
      ipAddress: await getClientIp(),
    });
    revalidateTag(CACHE_TAGS.news);
    revalidatePath("/");
    revalidatePath("/berita");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Artikel berita dihapus." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Gagal menghapus berita." };
  }
}

export async function saveOperationalHourAction(
  input: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = operationalHourSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data jam operasional belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const payload = {
      zoneName: d.zoneName,
      locationLabel: d.locationLabel,
      dayType: d.dayType,
      openTime: d.openTime,
      closeTime: d.closeTime,
      isOpenOverride: d.isOpenOverride ?? null,
      displayOrder: d.displayOrder,
    };

    let targetId = "";
    if (d.id) {
      await db.update(operationalHours).set(payload).where(eq(operationalHours.id, d.id));
      targetId = String(d.id);
    } else {
      const [inserted] = await db
        .insert(operationalHours)
        .values(payload)
        .returning({ id: operationalHours.id });
      targetId = String(inserted.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: d.id ? "CMS_HOURS_UPDATE" : "CMS_HOURS_CREATE",
      targetType: "operational_hour",
      targetId,
      metadata: { zoneName: d.zoneName, openTime: d.openTime, closeTime: d.closeTime },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.hours);
    revalidatePath("/");
    revalidatePath("/panduan");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Jam operasional zona berhasil diperbarui." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menyimpan jam operasional.",
    };
  }
}

export async function deleteOperationalHourAction(id: number): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    await db.delete(operationalHours).where(eq(operationalHours.id, id));
    await logAudit({
      actorId: session.user.id,
      action: "CMS_HOURS_DELETE",
      targetType: "operational_hour",
      targetId: String(id),
      ipAddress: await getClientIp(),
    });
    revalidateTag(CACHE_TAGS.hours);
    revalidatePath("/");
    revalidatePath("/panduan");
    revalidatePath("/admin/cms");
    return { ok: true, message: "Zona layanan berhasil dihapus." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menghapus zona layanan.",
    };
  }
}

export async function saveEResourceAction(input: Record<string, unknown>): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = eResourceSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data direktori E-Resource belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const payload = {
      name: d.name,
      category: d.category,
      description: d.description,
      logoText: d.logoText.toUpperCase(),
      logoUrl: normalizeOptionalHttpsUrl(d.logoUrl),
      url: d.url,
      isActive: d.isActive,
      displayOrder: d.displayOrder,
    };

    let targetId = "";
    if (d.id) {
      const [prev] = await db
        .select({ logoUrl: eResources.logoUrl })
        .from(eResources)
        .where(eq(eResources.id, d.id))
        .limit(1);
      await db.update(eResources).set(payload).where(eq(eResources.id, d.id));
      if (prev?.logoUrl && prev.logoUrl !== payload.logoUrl) {
        await deleteBlobIfManaged(prev.logoUrl);
      }
      targetId = String(d.id);
    } else {
      const [inserted] = await db
        .insert(eResources)
        .values(payload)
        .returning({ id: eResources.id });
      targetId = String(inserted.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: d.id ? "CMS_ERESOURCE_UPDATE" : "CMS_ERESOURCE_CREATE",
      targetType: "e_resource",
      targetId,
      metadata: { name: d.name },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.eResources);
    revalidatePath("/");
    revalidatePath("/admin/cms");
    return { ok: true, message: "E-Resource berhasil disimpan." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menyimpan E-Resource.",
    };
  }
}

export async function deleteEResourceAction(id: number): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const [prev] = await db
      .select({ logoUrl: eResources.logoUrl })
      .from(eResources)
      .where(eq(eResources.id, id))
      .limit(1);
    await db.delete(eResources).where(eq(eResources.id, id));
    if (prev?.logoUrl) {
      await deleteBlobIfManaged(prev.logoUrl);
    }
    await logAudit({
      actorId: session.user.id,
      action: "CMS_ERESOURCE_DELETE",
      targetType: "e_resource",
      targetId: String(id),
      ipAddress: await getClientIp(),
    });
    revalidateTag(CACHE_TAGS.eResources);
    revalidatePath("/");
    revalidatePath("/admin/cms");
    return { ok: true, message: "E-Resource dihapus." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menghapus E-Resource.",
    };
  }
}

