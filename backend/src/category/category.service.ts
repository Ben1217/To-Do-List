import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  isPrismaError,
  UNIQUE_CONSTRAINT_FAILED,
} from '../common/prisma-errors';
import { byName, isNameTaken } from '../common/unique-name';
import type { Category as CategoryRow } from '../generated/prisma/client';
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { toCategory } from './category.mapper';
import {
  validateCreateCategory,
  validateUpdateCategory,
} from './category.validation';

function nameTaken(name: string): ConflictException {
  return new ConflictException(`A category named "${name}" already exists.`);
}

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Category[]> {
    const rows = await this.prisma.category.findMany();

    return rows.map(toCategory).sort(byName);
  }

  async create(input: CreateCategoryInput): Promise<Category> {
    const data = validateCreateCategory(input);
    await this.assertNameFree(data.name);

    return this.write(data.name, () => this.prisma.category.create({ data }));
  }

  async update(id: number, input: UpdateCategoryInput): Promise<Category> {
    const data = validateUpdateCategory(input);
    const current = await this.findExisting(id);
    const name = data.name ?? current.name;
    await this.assertNameFree(name, id);

    return this.write(name, () =>
      this.prisma.category.update({ where: { id }, data }),
    );
  }

  /** Deletes a category; its tasks and templates are kept, without a category. */
  async remove(id: number): Promise<Category> {
    const category = await this.findExisting(id);
    const uncategorize = {
      where: { categoryId: id },
      data: { categoryId: null },
    };

    await this.prisma.$transaction([
      this.prisma.task.updateMany(uncategorize),
      this.prisma.taskTemplate.updateMany(uncategorize),
      this.prisma.category.delete({ where: { id } }),
    ]);

    return category;
  }

  private async findExisting(id: number): Promise<Category> {
    const row = await this.prisma.category.findUnique({ where: { id } });

    if (row === null) {
      throw new NotFoundException(`No category has id ${id}.`);
    }

    return toCategory(row);
  }

  /** Names are unique regardless of case, so "Work" and "work" cannot both exist. */
  private async assertNameFree(name: string, exceptId?: number): Promise<void> {
    const existing = await this.prisma.category.findMany({
      select: { id: true, name: true },
    });

    if (isNameTaken(existing, name, exceptId)) {
      throw nameTaken(name);
    }
  }

  /** The unique index still catches a clash that slips in between check and write. */
  private async write(
    name: string,
    operation: () => Promise<CategoryRow>,
  ): Promise<Category> {
    try {
      return toCategory(await operation());
    } catch (error: unknown) {
      if (isPrismaError(error, UNIQUE_CONSTRAINT_FAILED)) {
        throw nameTaken(name);
      }
      throw error;
    }
  }
}
