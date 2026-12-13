"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db, dbRead } from "@/db";
import { academicWorkFiles, academicWorks, dailyVisits } from "@/db/schema";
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
      const firstIssue = parsed.error.issues[0]?.message;
      return {
        ok: false,
        message: firstIssue ?? "Periksa kembali data dan berkas wajib karya ilmiah Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);
    const primaryFileUrl = d.files[0].fileUrl;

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
          fileUrl: primaryFileUrl,
          coverUrl,
          status: "PENDING",
          reviewerNote: "",
        })
        .returning({ id: academicWorks.id, workCode: academicWorks.workCode });

      await tx.insert(academicWorkFiles).values(
        d.files.map((f, idx) => ({
          workId: inserted.id,
          sectionCode: f.sectionCode,
          sectionLabel: f.sectionLabel,
          fileName: f.fileName,
          fileUrl: f.fileUrl,
          sortOrder: f.sortOrder || idx + 1,
        }))
      );

      return inserted;
    });

    await logAudit({
      actorId: session.user.id,
      action: "WORK_SUBMIT",
      targetType: "academic_work",
      targetId: created.id,
      metadata: {
        workCode: created.workCode,
        title: d.title,
        workType: d.workType,
        fileCount: d.files.length,
      },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return {
      ok: true,
      message: `Karya ilmiah berhasil diajukan (${created.workCode}, ${d.files.length} berkas) dan menunggu kurasi pustakawan.`,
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
      const firstIssue = parsed.error.issues[0]?.message;
      return {
        ok: false,
        message: firstIssue ?? "Periksa kembali data perbaikan karya Anda.",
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

    const oldFiles = await db
      .select({ fileUrl: academicWorkFiles.fileUrl })
      .from(academicWorkFiles)
      .where(eq(academicWorkFiles.workId, workId));

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);
    const primaryFileUrl = d.files[0].fileUrl;

    await db.transaction(async (tx) => {
      await tx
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
          fileUrl: primaryFileUrl,
          coverUrl,
          status: "PENDING",
          reviewerNote: "",
          updatedAt: new Date(),
        })
        .where(eq(academicWorks.id, workId));

      await tx.delete(academicWorkFiles).where(eq(academicWorkFiles.workId, workId));
      await tx.insert(academicWorkFiles).values(
        d.files.map((f, idx) => ({
          workId,
          sectionCode: f.sectionCode,
          sectionLabel: f.sectionLabel,
          fileName: f.fileName,
          fileUrl: f.fileUrl,
          sortOrder: f.sortOrder || idx + 1,
        }))
      );
    });

    const keptUrls = new Set(d.files.map((f) => f.fileUrl));
    for (const old of oldFiles) {
      if (!keptUrls.has(old.fileUrl)) {
        await deleteBlobIfManaged(old.fileUrl);
      }
    }
    if (existing.coverUrl && existing.coverUrl !== coverUrl) {
      await deleteBlobIfManaged(existing.coverUrl);
    }

    await logAudit({
      actorId: session.user.id,
      action: "WORK_RESUBMIT",
      targetType: "academic_work",
      targetId: workId,
      metadata: { title: d.title, fileCount: d.files.length },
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
      const firstIssue = parsed.error.issues[0]?.message;
      return {
        ok: false,
        message: firstIssue ?? "Data karya ilmiah belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const d = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(d.coverUrl);
    const primaryFileUrl = d.files[0].fileUrl;

    if (d.id) {
      const [existing] = await db
        .select()
        .from(academicWorks)
        .where(and(eq(academicWorks.id, d.id), isNull(academicWorks.deletedAt)))
        .limit(1);

      if (!existing) {
        return { ok: false, message: "Karya tidak ditemukan." };
      }

      const oldFiles = await db
        .select({ fileUrl: academicWorkFiles.fileUrl, downloadCount: academicWorkFiles.downloadCount })
        .from(academicWorkFiles)
        .where(eq(academicWorkFiles.workId, d.id));

      const oldCountMap = new Map(oldFiles.map((f) => [f.fileUrl, f.downloadCount]));

      await db.transaction(async (tx) => {
        await tx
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
            fileUrl: primaryFileUrl,
            coverUrl,
            status: d.status,
            reviewerNote: d.reviewerNote,
            reviewedBy: session.user.id,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(academicWorks.id, d.id!));

        await tx.delete(academicWorkFiles).where(eq(academicWorkFiles.workId, d.id!));
        await tx.insert(academicWorkFiles).values(
          d.files.map((f, idx) => ({
            workId: d.id!,
            sectionCode: f.sectionCode,
            sectionLabel: f.sectionLabel,
            fileName: f.fileName,
            fileUrl: f.fileUrl,
            sortOrder: f.sortOrder || idx + 1,
            downloadCount: oldCountMap.get(f.fileUrl) ?? 0,
          }))
        );
      });

      const keptUrls = new Set(d.files.map((f) => f.fileUrl));
      for (const old of oldFiles) {
        if (!keptUrls.has(old.fileUrl)) {
          await deleteBlobIfManaged(old.fileUrl);
        }
      }
      if (existing.coverUrl && existing.coverUrl !== coverUrl) {
        await deleteBlobIfManaged(existing.coverUrl);
      }

      await logAudit({
        actorId: session.user.id,
        action: "ADMIN_WORK_UPDATE",
        targetType: "academic_work",
        targetId: d.id,
        metadata: { title: d.title, status: d.status, fileCount: d.files.length },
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
            fileUrl: primaryFileUrl,
            coverUrl,
            status: d.status,
            reviewerNote: d.reviewerNote,
            reviewedBy: session.user.id,
            reviewedAt: new Date(),
          })
          .returning({ id: academicWorks.id, workCode: academicWorks.workCode });

        await tx.insert(academicWorkFiles).values(
          d.files.map((f, idx) => ({
            workId: inserted.id,
            sectionCode: f.sectionCode,
            sectionLabel: f.sectionLabel,
            fileName: f.fileName,
            fileUrl: f.fileUrl,
            sortOrder: f.sortOrder || idx + 1,
          }))
        );

        return inserted;
      });

      await logAudit({
        actorId: session.user.id,
        action: "ADMIN_WORK_CREATE",
        targetType: "academic_work",
        targetId: created.id,
        metadata: {
          workCode: created.workCode,
          title: d.title,
          status: d.status,
          fileCount: d.files.length,
        },
        ipAddress: await getClientIp(),
      });
    }

    revalidateTag(CACHE_TAGS.works);
    revalidatePath("/");
    revalidatePath("/karya");
    if (d.id) revalidatePath(`/karya/${d.id}`);
    revalidatePath("/dashboard");
    revalidatePath("/admin/works");
    return {
      ok: true,
      message: d.id
        ? "Perubahan karya ilmiah dan daftar berkas berhasil disimpan."
        : "Karya ilmiah baru berhasil diterbitkan.",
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
    revalidatePath("/");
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

/**
 * Unduh berkas digital karya ilmiah per bagian (WAJIB LOGIN).
 * Pengunjung tanpa login tidak pernah menerima URL berkas asli.
 */
export async function downloadWorkFileAction(
  workId: string,
  fileId?: string | null
): Promise<ActionResult<{ fileUrl: string; fileName: string }>> {
  try {
    const session = await getSession();
    if (!session) {
      return {
        ok: false,
        message: "Silakan masuk terlebih dahulu untuk mengunduh berkas karya ilmiah.",
      };
    }

    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message: "Ganti kata sandi bawaan Anda terlebih dahulu sebelum mengunduh berkas.",
      };
    }

    const [work] = await dbRead
      .select({
        id: academicWorks.id,
        userId: academicWorks.userId,
        fileUrl: academicWorks.fileUrl,
        status: academicWorks.status,
      })
      .from(academicWorks)
      .where(and(eq(academicWorks.id, workId), isNull(academicWorks.deletedAt)))
      .limit(1);

    const isPrivileged =
      session.user.role === "ADMIN" ||
      session.user.role === "STAFF" ||
      work?.userId === session.user.id;

    if (!work || (work.status !== "APPROVED" && !isPrivileged)) {
      return { ok: false, message: "Berkas karya ilmiah tidak tersedia." };
    }

    let resolvedUrl = work.fileUrl;
    let resolvedFileName = "dokumen_karya.pdf";

    if (fileId) {
      const [fileRow] = await dbRead
        .select()
        .from(academicWorkFiles)
        .where(and(eq(academicWorkFiles.id, fileId), eq(academicWorkFiles.workId, workId)))
        .limit(1);

      if (!fileRow) {
        return { ok: false, message: "Bagian berkas tidak ditemukan." };
      }

      resolvedUrl = fileRow.fileUrl;
      resolvedFileName = fileRow.fileName;

      await Promise.all([
        db
          .update(academicWorkFiles)
          .set({ downloadCount: sql`${academicWorkFiles.downloadCount} + 1` })
          .where(eq(academicWorkFiles.id, fileId)),
        db
          .update(academicWorks)
          .set({ downloadCount: sql`${academicWorks.downloadCount} + 1` })
          .where(eq(academicWorks.id, workId)),
        db.insert(dailyVisits).values({
          userId: session.user.id,
          memberCode: session.user.memberCode,
          visitType: "DIGITAL_ACCESS",
          zoneName: "Repositori Karya Ilmiah",
        }),
      ]);
    } else {
      await Promise.all([
        db
          .update(academicWorks)
          .set({ downloadCount: sql`${academicWorks.downloadCount} + 1` })
          .where(eq(academicWorks.id, workId)),
        db.insert(dailyVisits).values({
          userId: session.user.id,
          memberCode: session.user.memberCode,
          visitType: "DIGITAL_ACCESS",
          zoneName: "Repositori Karya Ilmiah",
        }),
      ]);
    }

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath(`/karya/${workId}`);
    return {
      ok: true,
      message: `Membuka berkas ${resolvedFileName}.`,
      data: { fileUrl: resolvedUrl, fileName: resolvedFileName },
    };
  } catch (err) {
    console.error("[downloadWorkFileAction] Error:", err);
    return { ok: false, message: "Gagal membuka berkas karya ilmiah." };
  }
}
