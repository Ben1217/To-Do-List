import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Task } from '../graphql';
import { PrismaService } from '../prisma/prisma.service';
import { SubtaskService } from './subtask.service';
import { TaskService } from './task.service';
import { MAX_SUBTASKS } from './task.validation';

const TASK: Task = {
  id: 1,
  title: 'Bake',
  status: 'PENDING',
  priority: 'MEDIUM',
  subtasks: [],
  position: 0,
  createdAt: new Date('2026-12-01T09:00:00.000Z'),
  updatedAt: new Date('2026-12-01T09:00:00.000Z'),
};

describe('SubtaskService', () => {
  const prisma = {
    subtask: {
      aggregate: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
  const taskService = { findExisting: jest.fn() };
  let service: SubtaskService;

  beforeEach(async () => {
    jest.resetAllMocks();
    taskService.findExisting.mockResolvedValue(TASK);
    const moduleRef = await Test.createTestingModule({
      providers: [
        SubtaskService,
        { provide: PrismaService, useValue: prisma },
        { provide: TaskService, useValue: taskService },
      ],
    }).compile();
    service = moduleRef.get(SubtaskService);
  });

  it('adds a step after the last one and returns the task', async () => {
    prisma.subtask.aggregate.mockResolvedValue({
      _count: 2,
      _max: { position: 4 },
    });

    await expect(service.add(1, '  Buy flour ')).resolves.toBe(TASK);
    expect(prisma.subtask.create).toHaveBeenCalledWith({
      data: { taskId: 1, title: 'Buy flour', position: 5 },
    });
  });

  it('gives the first step position 0', async () => {
    prisma.subtask.aggregate.mockResolvedValue({
      _count: 0,
      _max: { position: null },
    });

    await service.add(1, 'First');

    expect(prisma.subtask.create).toHaveBeenCalledWith({
      data: { taskId: 1, title: 'First', position: 0 },
    });
  });

  it('refuses a step beyond the limit', async () => {
    prisma.subtask.aggregate.mockResolvedValue({
      _count: MAX_SUBTASKS,
      _max: { position: 60 },
    });

    await expect(service.add(1, 'One more')).rejects.toThrow(
      new BadRequestException(
        `A task can have at most ${MAX_SUBTASKS} subtasks.`,
      ),
    );
    expect(prisma.subtask.create).not.toHaveBeenCalled();
  });

  it('rejects a blank step before touching the database', async () => {
    await expect(service.add(1, '   ')).rejects.toThrow(BadRequestException);
    expect(taskService.findExisting).not.toHaveBeenCalled();
  });

  it('cannot add a step to a missing task', async () => {
    taskService.findExisting.mockRejectedValue(new NotFoundException());

    await expect(service.add(9, 'Step')).rejects.toThrow(NotFoundException);
  });

  it('updates a step of a task that still exists', async () => {
    prisma.subtask.findFirst.mockResolvedValue({ taskId: 1 });

    await expect(service.update(5, { completed: true })).resolves.toBe(TASK);
    expect(prisma.subtask.findFirst).toHaveBeenCalledWith({
      where: { id: 5, task: { deletedAt: null } },
      select: { taskId: true },
    });
    expect(prisma.subtask.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { completed: true },
    });
    expect(taskService.findExisting).toHaveBeenCalledWith(1);
  });

  it('throws NotFoundException for a missing step', async () => {
    prisma.subtask.findFirst.mockResolvedValue(null);

    await expect(service.update(5, { title: 'x' })).rejects.toThrow(
      new NotFoundException('No subtask has id 5.'),
    );
    await expect(service.remove(5)).rejects.toThrow(NotFoundException);
  });

  it('removes a step and returns its task', async () => {
    prisma.subtask.findFirst.mockResolvedValue({ taskId: 1 });

    await expect(service.remove(5)).resolves.toBe(TASK);
    expect(prisma.subtask.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });
});
