import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { assertCategoryExists } from '../category/category-lookup';
import type { Prisma } from '../generated/prisma/client';
import type {
  CreateTaskInput,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { TASK_INCLUDE, TASK_ORDER, toTask } from './task.mapper';
import {
  validateCreateTask,
  validateReorderIds,
  validateUpdateTask,
} from './task.validation';

/** How long a deleted task can still be restored before it is removed for good. */
export const TRASH_RETENTION_MS = 24 * 60 * 60 * 1000;

/** completedAt follows the status: set when a task becomes completed, cleared when it is reopened. */
function completionChange(
  previous: TaskStatus,
  next: TaskStatus | undefined,
): { completedAt?: Date | null } {
  if (next === undefined || next === previous) {
    return {};
  }

  return { completedAt: next === 'COMPLETED' ? new Date() : null };
}

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Task[]> {
    const rows = await this.prisma.task.findMany({
      where: { deletedAt: null },
      include: TASK_INCLUDE,
      orderBy: TASK_ORDER,
    });

    return rows.map(toTask);
  }

  async findOne(id: number): Promise<Task | null> {
    const row = await this.prisma.task.findFirst({
      where: { id, deletedAt: null },
      include: TASK_INCLUDE,
    });

    return row === null ? null : toTask(row);
  }

  /** The task with this id; NotFoundException when there is none or it was deleted. */
  async findExisting(id: number): Promise<Task> {
    const task = await this.findOne(id);

    if (task === null) {
      throw new NotFoundException(`No task has id ${id}.`);
    }

    return task;
  }

  /** Adds a task at the top of the user's order, with any steps it was given. */
  async create(input: CreateTaskInput): Promise<Task> {
    const { subtasks, ...fields } = validateCreateTask(input);
    await assertCategoryExists(this.prisma, fields.categoryId);
    const position = await this.topPosition();

    const row = await this.prisma.task.create({
      data: {
        ...fields,
        position,
        completedAt: fields.status === 'COMPLETED' ? new Date() : null,
        subtasks: {
          create: subtasks.map((title, index) => ({ title, position: index })),
        },
      },
      include: TASK_INCLUDE,
    });

    return toTask(row);
  }

  async update(id: number, input: UpdateTaskInput): Promise<Task> {
    const data = validateUpdateTask(input);
    const current = await this.findExisting(id);
    await assertCategoryExists(this.prisma, data.categoryId);

    return this.save(id, {
      ...data,
      ...completionChange(current.status, data.status),
    });
  }

  /** Completes a pending or in-progress task, or reopens a completed one as pending. */
  async toggle(id: number): Promise<Task> {
    const current = await this.findExisting(id);
    const status: TaskStatus =
      current.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';

    return this.save(id, {
      status,
      ...completionChange(current.status, status),
    });
  }

  /** Deletes a task so it can still be restored, and purges tasks deleted long ago. */
  async remove(id: number): Promise<Task> {
    await this.findExisting(id);
    const deletedAt = new Date();
    const task = await this.save(id, { deletedAt });
    await this.purgeDeletedBefore(
      new Date(deletedAt.getTime() - TRASH_RETENTION_MS),
    );

    return task;
  }

  async restore(id: number): Promise<Task> {
    const row = await this.prisma.task.findUnique({
      where: { id },
      select: { id: true },
    });

    if (row === null) {
      throw new NotFoundException(`No task has id ${id}.`);
    }

    return this.save(id, { deletedAt: null });
  }

  /** Gives the listed tasks positions 0, 1, 2… in that order; returns every task. */
  async reorder(ids: readonly number[]): Promise<Task[]> {
    const order = validateReorderIds(ids);
    const found = await this.prisma.task.findMany({
      where: { id: { in: order }, deletedAt: null },
      select: { id: true },
    });
    const foundIds = new Set(found.map((row) => row.id));
    const missing = order.find((id) => !foundIds.has(id));

    if (missing !== undefined) {
      throw new NotFoundException(`No task has id ${missing}.`);
    }

    await this.prisma.$transaction(
      order.map((id, position) =>
        this.prisma.task.update({ where: { id }, data: { position } }),
      ),
    );

    return this.findAll();
  }

  private async save(
    id: number,
    data: Prisma.TaskUncheckedUpdateInput,
  ): Promise<Task> {
    const row = await this.prisma.task.update({
      where: { id },
      data,
      include: TASK_INCLUDE,
    });

    return toTask(row);
  }

  /** One less than the lowest position, so a new task comes first. */
  private async topPosition(): Promise<number> {
    const { _min } = await this.prisma.task.aggregate({
      _min: { position: true },
    });

    return (_min.position ?? 1) - 1;
  }

  /**
   * Removes tasks deleted before the cutoff for good, with their steps. The
   * steps are deleted explicitly, so purging never relies on SQLite foreign
   * keys. The delete the user asked for is already saved, so a failure here is
   * logged instead of reported as a failed delete; the next delete tries again.
   */
  private async purgeDeletedBefore(cutoff: Date): Promise<void> {
    const expired = { deletedAt: { lt: cutoff } };

    try {
      await this.prisma.$transaction([
        this.prisma.subtask.deleteMany({ where: { task: expired } }),
        this.prisma.task.deleteMany({ where: expired }),
      ]);
    } catch (error) {
      this.logger.error(
        'Could not remove tasks deleted over a day ago.',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
