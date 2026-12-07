"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { academicWorks, dailyVisits } from "@/db/schema";
import { getSession, requireAuth, requireRole } from "@/lib/auth";
import { deleteBlobIfManaged } from "@/lib/blob-server";
import { CACHE_TAGS } from "@/lib/queries";
import {
  checkRateLimit,
  getClientIp,
  logAudit,
  normalizeOptionalHttpsUrl,
} from "@/lib/security";
import { generateNextWorkCode } from "@/lib/sequences";
import { adminWorkSchema, moderateWorkSchema, studentWorkSchema } from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function submitAcademicWorkAction(
  input: Record<string, unknown>
): Promise<ActionResult<{ workCode: string }>> {
  try {
    const session = await requireAuth();
    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message: "Ganti kata sandi bawaan Anda terlebih dahulu sebelum mengunggah karya ilmiah.",
      };
    }

    const rate = await checkRateLimit(`work_submit:${session.user.id}`, 8, 60);
    if (!rate.allowed) {
      return {
        ok: false,
        message: "Batas pengajuan karya sementara tercapai. Coba kembali dalam beberapa saat.",
      };
    }

    const parsed = studentWorkSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali data karya ilmiah Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);

    const created = await db.transaction(async (tx) => {
      const workCode = await generateNextWorkCode(tx);
      const [inserted] = await tx
        .insert(academicWorks)
        .values({
          workCode,
          userId: session.user.id,
          authorName: d.authorName,
          authorNim: session.user.nim ?? null,
          prodi: d.prodi || session.user.prodi || "",
          semester: d.semester || session.user.semester || "",
          workType: d.workType,
          title: d.title,
          abstract: d.abstract,
          keywords: d.keywords,
          advisor: d.advisor,
          publishYear: d.publishYear,
          fileUrl: d.fileUrl,
          coverUrl,
          status: "PENDING",
          reviewerNote: "",
        })
        .returning({ id: academicWorks.id, workCode: academicWorks.workCode });
      return inserted;
    });

    await logAudit({
      actorId: session.user.id,
      action: "WORK_SUBMIT",
      targetType: "academic_work",
      targetId: created.id,
      metadata: { workCode: created.workCode, title: d.title, workType: d.workType },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return {
      ok: true,
      message: `Karya ilmiah berhasil diajukan (${created.workCode}) dan menunggu kurasi pustakawan.`,
      data: { workCode: created.workCode },
    };
  } catch (err) {
    console.error("[submitAcademicWorkAction] Error:", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengajukan karya ilmiah.",
    };
  }
}

export async function updateOwnAcademicWorkAction(
  workId: string,
  input: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message: "Ganti kata sandi bawaan Anda terlebih dahulu.",
      };
    }

    const parsed = studentWorkSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali data perbaikan karya Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const [existing] = await db
      .select()
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.id, workId),
          eq(academicWorks.userId, session.user.id),
          isNull(academicWorks.deletedAt)
        )
      )
      .limit(1);

    if (!existing) {
      return { ok: false, message: "Karya tidak ditemukan atau bukan milik akun Anda." };
    }

    if (existing.status !== "PENDING" && existing.status !== "REVISION") {
      return {
        ok: false,
        message: "Karya yang sudah disetujui atau ditolak tidak dapat diubah secara mandiri.",
      };
    }

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);

    await db
      .update(academicWorks)
      .set({
        authorName: d.authorName,
        prodi: d.prodi,
        semester: d.semester,
        workType: d.workType,
        title: d.title,
        abstract: d.abstract,
        keywords: d.keywords,
        advisor: d.advisor,
        publishYear: d.publishYear,
        fileUrl: d.fileUrl,
        coverUrl,
        status: "PENDING",
        reviewerNote: "",
        updatedAt: new Date(),
      })
      .where(eq(academicWorks.id, workId));

    if (existing.fileUrl !== d.fileUrl) {
      await deleteBlobIfManaged(existing.fileUrl);
    }
    if (existing.coverUrl && existing.coverUrl !== coverUrl) {
      await deleteBlobIfManaged(existing.coverUrl);
    }

    await logAudit({
      actorId: session.user.id,
      action: "WORK_RESUBMIT",
      targetType: "academic_work",
      targetId: workId,
      metadata: { title: d.title },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return {
      ok: true,
      message: "Perbaikan karya berhasil dikirim ulang dan masuk antrean kurasi pustakawan.",
    };
  } catch (err) {
    console.error("[updateOwnAcademicWorkAction] Error:", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui karya ilmiah.",
    };
  }
}

export async function deleteOwnAcademicWorkAction(workId: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const [existing] = await db
      .select()
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.id, workId),
          eq(academicWorks.userId, session.user.id),
          isNull(academicWorks.deletedAt)
        )
      )
      .limit(1);

    if (!existing) {
      return { ok: false, message: "Karya tidak ditemukan." };
    }
    if (existing.status === "APPROVED") {
      return {
        ok: false,
        message: "Karya yang sudah terbit di repositori hanya dapat diarsipkan oleh pustakawan.",
      };
    }

    await db
      .update(academicWorks)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(academicWorks.id, workId));

    await logAudit({
      actorId: session.user.id,
      action: "WORK_DELETE_OWN",
      targetType: "academic_work",
      targetId: workId,
      metadata: { workCode: existing.workCode },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return { ok: true, message: "Pengajuan karya berhasil dibatalkan." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menghapus karya.",
    };
  }
}

export async function adminSaveAcademicWorkAction(
  input: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = adminWorkSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data karya ilmiah belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);

    if (d.id) {
      const [existing] = await db
        .select()
        .from(academicWorks)
        .where(and(eq(academicWorks.id, d.id), isNull(academicWorks.deletedAt)))
        .limit(1);

      if (!existing) {
        return { ok: false, message: "Karya tidak ditemukan." };
      }

      await db
        .update(academicWorks)
        .set({
          authorName: d.authorName,
          authorNim: d.authorNim?.trim() || null,
          prodi: d.prodi,
          semester: d.semester,
          workType: d.workType,
          title: d.title,
          abstract: d.abstract,
          keywords: d.keywords,
          advisor: d.advisor,
          publishYear: d.publishYear,
          fileUrl: d.fileUrl,
          coverUrl,
          status: d.status,
          reviewerNote: d.reviewerNote,
          reviewedBy: session.user.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(academicWorks.id, d.id));

      if (existing.fileUrl !== d.fileUrl) {
        await deleteBlobIfManaged(existing.fileUrl);
      }
      if (existing.coverUrl && existing.coverUrl !== coverUrl) {
        await deleteBlobIfManaged(existing.coverUrl);
      }

      await logAudit({
        actorId: session.user.id,
        action: "ADMIN_WORK_UPDATE",
        targetType: "academic_work",
        targetId: d.id,
        metadata: { title: d.title, status: d.status },
        ipAddress: await getClientIp(),
      });
    } else {
      const created = await db.transaction(async (tx) => {
        const workCode = await generateNextWorkCode(tx);
        const [inserted] = await tx
          .insert(academicWorks)
          .values({
            workCode,
            userId: session.user.id,
            authorName: d.authorName,
            authorNim: d.authorNim?.trim() || null,
            prodi: d.prodi,
            semester: d.semester,
            workType: d.workType,
            title: d.title,
            abstract: d.abstract,
            keywords: d.keywords,
            advisor: d.advisor,
            publishYear: d.publishYear,
            fileUrl: d.fileUrl,
            coverUrl,
            status: d.status,
            reviewerNote: d.reviewerNote,
            reviewedBy: session.user.id,
            reviewedAt: new Date(),
          })
          .returning({ id: academicWorks.id, workCode: academicWorks.workCode });
        return inserted;
      });

      await logAudit({
        actorId: session.user.id,
        action: "ADMIN_WORK_CREATE",
        targetType: "academic_work",
        targetId: created.id,
        metadata: { workCode: created.workCode, title: d.title, status: d.status },
        ipAddress: await getClientIp(),
      });
    }

    revalidateTag(CACHE_TAGS.works);
    revalidatePath("/");
    revalidatePath("/karya");
    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return {
      ok: true,
      message: d.id ? "Perubahan karya ilmiah berhasil disimpan." : "Karya ilmiah baru berhasil diterbitkan.",
    };
  } catch (err) {
    console.error("[adminSaveAcademicWorkAction] Error:", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menyimpan karya ilmiah.",
    };
  }
}

export async function adminModerateWorkAction(input: {
  workId: string;
  status: "PENDING" | "REVISION" | "APPROVED" | "REJECTED";
  reviewerNote: string;
}): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = moderateWorkSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Data moderasi tidak valid.",
      };
    }

    const { workId, status, reviewerNote } = parsed.data;
    const [existing] = await db
      .select({ id: academicWorks.id, title: academicWorks.title })
      .from(academicWorks)
      .where(and(eq(academicWorks.id, workId), isNull(academicWorks.deletedAt)))
      .limit(1);

    if (!existing) {
      return { ok: false, message: "Karya tidak ditemukan." };
    }

    await db
      .update(academicWorks)
      .set({
        status,
        reviewerNote,
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(academicWorks.id, workId));

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_WORK_MODERATE",
      targetType: "academic_work",
      targetId: workId,
      metadata: { title: existing.title, status, reviewerNote },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.works);
    revalidatePath("/");
    revalidatePath("/karya");
    revalidatePath(`/karya/${workId}`);
    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return { ok: true, message: "Status kurasi karya berhasil diperbarui." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui status karya.",
    };
  }
}

export async function adminArchiveWorkAction(workId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const [existing] = await db
      .select({ id: academicWorks.id, workCode: academicWorks.workCode })
      .from(academicWorks)
      .where(and(eq(academicWorks.id, workId), isNull(academicWorks.deletedAt)))
      .limit(1);

    if (!existing) {
      return { ok: false, message: "Karya tidak ditemukan." };
    }

    await db
      .update(academicWorks)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(academicWorks.id, workId));

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_WORK_ARCHIVE",
      targetType: "academic_work",
      targetId: workId,
      metadata: { workCode: existing.workCode },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.works);
    revalidatePath("/karya");
    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return { ok: true, message: "Karya ilmiah berhasil diarsipkan." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengarsipkan karya.",
    };
  }
}

export async function recordWorkDownloadAction(workId: string): Promise<ActionResult<{ fileUrl: string }>> {
  try {
    const [work] = await db
      .select({
        id: academicWorks.id,
        fileUrl: academicWorks.fileUrl,
        status: academicWorks.status,
      })
      .from(academicWorks)
      .where(and(eq(academicWorks.id, workId), isNull(academicWorks.deletedAt)))
      .limit(1);

    if (!work || work.status !== "APPROVED") {
      return { ok: false, message: "Berkas karya tidak tersedia." };
    }

    const session = await getSession();

    await Promise.all([
      db
        .update(academicWorks)
        .set({ downloadCount: sql`${academicWorks.downloadCount} + 1` })
        .where(eq(academicWorks.id, workId)),
      db.insert(dailyVisits).values({
        userId: session?.user.id ?? null,
        memberCode: session?.user.memberCode ?? null,
        visitType: "DIGITAL_ACCESS",
        zoneName: "Repositori Karya Ilmiah",
      }),
    ]);

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath(`/karya/${workId}`);
    return { ok: true, message: "Membuka dokumen karya ilmiah.", data: { fileUrl: work.fileUrl } };
  } catch {
    return { ok: false, message: "Gagal membuka dokumen karya ilmiah." };
  }
}

