import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Rejects a category id that does not exist, so a task or template never
 * points at a missing category. A null or missing id means "no category".
 */
export async function assertCategoryExists(
  prisma: PrismaService,
  categoryId: number | null | undefined,
): Promise<void> {
  if (categoryId === null || categoryId === undefined) {
    return;
  }

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });

  if (category === null) {
    throw new BadRequestException(`No category has id ${categoryId}.`);
  }
}
