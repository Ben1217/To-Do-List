import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Task, UpdateSubtaskInput } from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { TaskService } from './task.service';
import {
  MAX_SUBTASKS,
  subtaskTitle,
  validateUpdateSubtask,
} from './task.validation';

/** Adds, changes and removes the steps of a task. Each change returns the whole task. */
@Injectable()
export class SubtaskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly taskService: TaskService,
  ) {}

  /** Adds a step after the task's last step. */
  async add(taskId: number, title: string): Promise<Task> {
    const cleanTitle = subtaskTitle(title);
    await this.taskService.findExisting(taskId);
    const { _count, _max } = await this.prisma.subtask.aggregate({
      where: { taskId },
      _count: true,
      _max: { position: true },
    });

    if (_count >= MAX_SUBTASKS) {
      throw new BadRequestException(
        `A task can have at most ${MAX_SUBTASKS} subtasks.`,
      );
    }

    await this.prisma.subtask.create({
      data: { taskId, title: cleanTitle, position: (_max.position ?? -1) + 1 },
    });

    return this.taskService.findExisting(taskId);
  }

  async update(id: number, input: UpdateSubtaskInput): Promise<Task> {
    const data = validateUpdateSubtask(input);
    const { taskId } = await this.findExisting(id);
    await this.prisma.subtask.update({ where: { id }, data });

    return this.taskService.findExisting(taskId);
  }

  async remove(id: number): Promise<Task> {
    const { taskId } = await this.findExisting(id);
    await this.prisma.subtask.delete({ where: { id } });

    return this.taskService.findExisting(taskId);
  }

  /** A step of a task that has not been deleted; NotFoundException otherwise. */
  private async findExisting(id: number): Promise<{ taskId: number }> {
    const subtask = await this.prisma.subtask.findFirst({
      where: { id, task: { deletedAt: null } },
      select: { taskId: true },
    });

    if (subtask === null) {
      throw new NotFoundException(`No subtask has id ${id}.`);
    }

    return subtask;
  }
}
