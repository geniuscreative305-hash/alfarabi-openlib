"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, dbRead } from "@/db";
import { academicWorks, workComparisons, type WorkAiComparison, type WorkAiResume } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkRateLimit, getClientIp, logAudit } from "@/lib/security";
import { generateWorkComparison, generateWorkResume } from "@/lib/work-ai";
import type { ActionResult } from "./auth";

export async function generateWorkResumeAction(
  workId: string
): Promise<ActionResult<WorkAiResume>> {
  try {
    const session = await getSession();
    if (!session) {
      return {
        ok: false,
        message: "Silakan masuk terlebih dahulu untuk membuat Resume AI.",
      };
    }

    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message: "Ganti kata sandi bawaan Anda terlebih dahulu.",
      };
    }

    const rate = await checkRateLimit(`ai_work:${session.user.id}`, 15, 60);
    if (!rate.allowed) {
      return {
        ok: false,
        message: "Batas permintaan analisis AI sementara tercapai. Coba lagi nanti.",
      };
    }

    const [work] = await dbRead
      .select()
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.id, workId),
          eq(academicWorks.status, "APPROVED"),
          isNull(academicWorks.deletedAt)
        )
      )
      .limit(1);

    if (!work) {
      return { ok: false, message: "Karya ilmiah tidak ditemukan." };
    }

    if (work.aiResume) {
      return {
        ok: true,
        message: "Resume AI sudah tersedia.",
        data: work.aiResume,
      };
    }

    const resume = await generateWorkResume({
      title: work.title,
      authorName: work.authorName,
      prodi: work.prodi,
      workType: work.workType,
      publishYear: work.publishYear,
      advisor: work.advisor,
      keywords: work.keywords,
      abstract: work.abstract,
    });

    await db
      .update(academicWorks)
      .set({
        aiResume: resume,
        aiResumeGeneratedAt: new Date(),
      })
      .where(eq(academicWorks.id, workId));

    await logAudit({
      actorId: session.user.id,
      action: "AI_WORK_RESUME",
      targetType: "academic_work",
      targetId: workId,
      metadata: { providerMode: resume.providerMode },
      ipAddress: await getClientIp(),
    });

    revalidatePath(`/karya/${workId}`);
    return {
      ok: true,
      message: "Resume AI berhasil dibuat dan disimpan.",
      data: resume,
    };
  } catch (err) {
    console.error("[generateWorkResumeAction] Error:", err);
    return { ok: false, message: "Gagal membuat Resume AI saat ini." };
  }
}

export async function compareWorksWithAiAction(
  sourceWorkId: string,
  targetWorkId: string
): Promise<ActionResult<{ id: string; targetTitle: string; comparison: WorkAiComparison }>> {
  try {
    const session = await getSession();
    if (!session) {
      return {
        ok: false,
        message: "Silakan masuk terlebih dahulu untuk menggunakan Komparasi AI.",
      };
    }

    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message: "Ganti kata sandi bawaan Anda terlebih dahulu.",
      };
    }

    if (sourceWorkId === targetWorkId) {
      return { ok: false, message: "Pilih karya pembanding yang berbeda dari karya ini." };
    }

    const rate = await checkRateLimit(`ai_work:${session.user.id}`, 15, 60);
    if (!rate.allowed) {
      return {
        ok: false,
        message: "Batas permintaan analisis AI sementara tercapai. Coba lagi nanti.",
      };
    }

    const [sourceArr, targetArr] = await Promise.all([
      dbRead
        .select()
        .from(academicWorks)
        .where(
          and(
            eq(academicWorks.id, sourceWorkId),
            eq(academicWorks.status, "APPROVED"),
            isNull(academicWorks.deletedAt)
          )
        )
        .limit(1),
      dbRead
        .select()
        .from(academicWorks)
        .where(
          and(
            eq(academicWorks.id, targetWorkId),
            eq(academicWorks.status, "APPROVED"),
            isNull(academicWorks.deletedAt)
          )
        )
        .limit(1),
    ]);

    const source = sourceArr[0];
    const target = targetArr[0];

    if (!source || !target) {
      return { ok: false, message: "Salah satu karya pembanding tidak ditemukan." };
    }

    const comparison = await generateWorkComparison(
      {
        title: source.title,
        authorName: source.authorName,
        prodi: source.prodi,
        workType: source.workType,
        publishYear: source.publishYear,
        advisor: source.advisor,
        keywords: source.keywords,
        abstract: source.abstract,
      },
      {
        title: target.title,
        authorName: target.authorName,
        prodi: target.prodi,
        workType: target.workType,
        publishYear: target.publishYear,
        advisor: target.advisor,
        keywords: target.keywords,
        abstract: target.abstract,
      }
    );

    const [inserted] = await db
      .insert(workComparisons)
      .values({
        sourceWorkId,
        targetWorkId,
        userId: session.user.id,
        comparison,
        providerMode: comparison.providerMode,
      })
      .returning({ id: workComparisons.id });

    await logAudit({
      actorId: session.user.id,
      action: "AI_WORK_COMPARE",
      targetType: "work_comparison",
      targetId: inserted.id,
      metadata: {
        sourceWorkId,
        targetWorkId,
        providerMode: comparison.providerMode,
      },
      ipAddress: await getClientIp(),
    });

    revalidatePath(`/karya/${sourceWorkId}`);
    return {
      ok: true,
      message: "Komparasi literatur AI berhasil dibuat.",
      data: {
        id: inserted.id,
        targetTitle: target.title,
        comparison,
      },
    };
  } catch (err) {
    console.error("[compareWorksWithAiAction] Error:", err);
    return { ok: false, message: "Gagal menjalankan Komparasi AI." };
  }
}

