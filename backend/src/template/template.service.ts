import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertCategoryExists } from '../category/category-lookup';
import {
  isPrismaError,
  UNIQUE_CONSTRAINT_FAILED,
} from '../common/prisma-errors';
import { byName, isNameTaken } from '../common/unique-name';
import type { CreateTaskTemplateInput, TaskTemplate } from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { toTemplate } from './template.mapper';
import { validateCreateTemplate } from './template.validation';

function nameTaken(name: string): ConflictException {
  return new ConflictException(`A template named "${name}" already exists.`);
}

@Injectable()
export class TemplateService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<TaskTemplate[]> {
    const rows = await this.prisma.taskTemplate.findMany();

    return rows.map(toTemplate).sort(byName);
  }

  async create(input: CreateTaskTemplateInput): Promise<TaskTemplate> {
    const { subtasks, ...fields } = validateCreateTemplate(input);
    await assertCategoryExists(this.prisma, fields.categoryId);
    const existing = await this.prisma.taskTemplate.findMany({
      select: { id: true, name: true },
    });

    if (isNameTaken(existing, fields.name)) {
      throw nameTaken(fields.name);
    }

    try {
      const row = await this.prisma.taskTemplate.create({
        data: { ...fields, subtasks: JSON.stringify(subtasks) },
      });
      return toTemplate(row);
    } catch (error: unknown) {
      if (isPrismaError(error, UNIQUE_CONSTRAINT_FAILED)) {
        throw nameTaken(fields.name);
      }
      throw error;
    }
  }

  async remove(id: number): Promise<TaskTemplate> {
    const row = await this.prisma.taskTemplate.findUnique({ where: { id } });

    if (row === null) {
      throw new NotFoundException(`No template has id ${id}.`);
    }

    await this.prisma.taskTemplate.delete({ where: { id } });

    return toTemplate(row);
  }
}
