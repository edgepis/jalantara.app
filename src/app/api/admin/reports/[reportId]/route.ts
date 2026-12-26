import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { deleteReport } from "@/lib/firestore-data";
import { hasSameOrigin } from "@/lib/request-security";
import { deleteStoredObjects } from "@/lib/storage-media";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ reportId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Hanya petugas yang dapat menghapus laporan." }, { status: 403 });
  }

  const { reportId } = await context.params;
  if (!reportId) {
    return NextResponse.json({ error: "ID laporan tidak valid." }, { status: 400 });
  }

  try {
    const result = await deleteReport(reportId);
    if (!result.deleted) {
      return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
    }
    await deleteStoredObjects(result.mediaObjectKeys);

    revalidatePath("/");
    revalidatePath("/admin/laporan");
    revalidatePath(`/admin/laporan/${reportId}`);
    revalidatePath("/admin/rekap");
    revalidatePath("/akun/laporan");
    revalidatePath(`/akun/laporan/${reportId}`);
    revalidatePath(`/laporan/${reportId}`);

    return NextResponse.json({ ok: true, deletedMediaCount: result.mediaObjectKeys.length });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Laporan tidak dapat dihapus.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
