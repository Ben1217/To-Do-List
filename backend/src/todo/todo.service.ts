import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Todo } from '../generated/prisma/client';
import type { CreateTodoInput, UpdateTodoInput } from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { validateCreateInput, validateUpdateInput } from './todo.validation';

/** Prisma's error code for "the record to update or delete does not exist". */
const RECORD_NOT_FOUND = 'P2025';

/** Turns Prisma's "record not found" into a NotFoundException; other errors pass through. */
function toNotFound(error: unknown, id: number): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === RECORD_NOT_FOUND
  ) {
    return new NotFoundException(`No to-do has id ${id}.`);
  }

  return error;
}

@Injectable()
export class TodoService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Todo[]> {
    return this.prisma.todo.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  findOne(id: number): Promise<Todo | null> {
    return this.prisma.todo.findUnique({ where: { id } });
  }

  async create(input: CreateTodoInput): Promise<Todo> {
    const data = validateCreateInput(input);

    return this.prisma.todo.create({ data });
  }

  async update(id: number, input: UpdateTodoInput): Promise<Todo> {
    const data = validateUpdateInput(input);

    try {
      return await this.prisma.todo.update({ where: { id }, data });
    } catch (error: unknown) {
      throw toNotFound(error, id);
    }
  }

  async remove(id: number): Promise<Todo> {
    try {
      return await this.prisma.todo.delete({ where: { id } });
    } catch (error: unknown) {
      throw toNotFound(error, id);
    }
  }
}
