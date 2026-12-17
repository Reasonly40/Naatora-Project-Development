import type { Prisma } from '../generated/prisma/client';

/**
 * Mengunci baris proyek sampai transaksi selesai. Dua perubahan keanggotaan pada proyek yang
 * sama jadi berjalan bergantian, sehingga aturan "minimal satu Owner" tidak bisa dilanggar
 * oleh dua permintaan yang bersamaan (mis. dua Owner saling menurunkan role).
 */
export async function lockProject(tx: Prisma.TransactionClient, projectId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;
}