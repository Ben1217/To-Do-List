import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TASK_INCLUDE, TASK_ORDER, type TaskRow } from './task.mapper';
import { TaskService, TRASH_RETENTION_MS } from './task.service';

const CREATED = new Date('2026-12-01T09:00:00.000Z');
/** Matches any Date; typed unknown so it can sit inside expected objects. */
const ANY_DATE: unknown = expect.any(Date);

function taskRow(overrides: Partial<TaskRow> = {}): TaskRow {
  return {
    id: 1,
    title: 'Buy milk',
    description: null,
    status: 'PENDING',
    priority: 'MEDIUM',
    dueDate: null,
    position: 0,
    completedAt: null,
    deletedAt: null,
    categoryId: null,
    category: null,
    subtasks: [],
    createdAt: CREATED,
    updatedAt: CREATED,
    ...overrides,
  };
}

describe('TaskService', () => {
  const prisma = {
    task: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      aggregate: jest.fn(),
    },
    subtask: { deleteMany: jest.fn() },
    category: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: TaskService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [TaskService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(TaskService);
  });

  describe('reading', () => {
    it('lists tasks that are not deleted, in the user order, with their relations', async () => {
      prisma.task.findMany.mockResolvedValue([
        taskRow({
          category: {
            id: 2,
            name: 'Work',
            color: 'PURPLE',
            createdAt: CREATED,
            updatedAt: CREATED,
          },
          categoryId: 2,
          subtasks: [
            {
              id: 9,
              title: 'Step',
              completed: true,
              position: 0,
              taskId: 1,
              createdAt: CREATED,
              updatedAt: CREATED,
            },
          ],
        }),
      ]);

      const [task] = await service.findAll();

      expect(prisma.task.findMany).toHaveBeenCalledWith({
        where: { deletedAt: null },
        include: TASK_INCLUDE,
        orderBy: TASK_ORDER,
      });
      expect(task.category).toEqual({
        id: 2,
        name: 'Work',
        color: 'PURPLE',
        createdAt: CREATED,
        updatedAt: CREATED,
      });
      expect(task.subtasks).toEqual([
        { id: 9, title: 'Step', completed: true },
      ]);
    });

    it('finds one task, or null when it is missing or deleted', async () => {
      prisma.task.findFirst.mockResolvedValueOnce(taskRow());
      prisma.task.findFirst.mockResolvedValueOnce(null);

      await expect(service.findOne(1)).resolves.toMatchObject({ id: 1 });
      await expect(service.findOne(2)).resolves.toBeNull();
      expect(prisma.task.findFirst).toHaveBeenCalledWith({
        where: { id: 1, deletedAt: null },
        include: TASK_INCLUDE,
      });
    });

    it('fails loudly when the database holds an unknown status', async () => {
      prisma.task.findMany.mockResolvedValue([taskRow({ status: 'DONE' })]);

      await expect(service.findAll()).rejects.toThrow(
        'Unexpected task status "DONE" in the database.',
      );
    });
  });

  describe('create', () => {
    it('adds the task above every other task, with its steps', async () => {
      prisma.task.aggregate.mockResolvedValue({ _min: { position: 3 } });
      prisma.task.create.mockResolvedValue(taskRow({ position: 2 }));

      await service.create({ title: ' Bake ', subtasks: ['Buy flour'] });

      expect(prisma.task.create).toHaveBeenCalledWith({
        data: {
          title: 'Bake',
          description: null,
          status: 'PENDING',
          priority: 'MEDIUM',
          dueDate: null,
          categoryId: null,
          position: 2,
          completedAt: null,
          subtasks: { create: [{ title: 'Buy flour', position: 0 }] },
        },
        include: TASK_INCLUDE,
      });
    });

    it('starts at position 0 and records completion for a completed task', async () => {
      prisma.task.aggregate.mockResolvedValue({ _min: { position: null } });
      prisma.task.create.mockResolvedValue(taskRow());

      await service.create({ title: 'Done already', status: 'COMPLETED' });

      expect(prisma.task.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            position: 0,
            completedAt: ANY_DATE,
          }) as unknown,
        }),
      );
    });

    it('rejects an unknown category without creating anything', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ title: 'A', categoryId: 99 }),
      ).rejects.toThrow(new BadRequestException('No category has id 99.'));
      expect(prisma.task.create).not.toHaveBeenCalled();
    });

    it('accepts a category that exists', async () => {
      prisma.category.findUnique.mockResolvedValue({ id: 2 });
      prisma.task.aggregate.mockResolvedValue({ _min: { position: 0 } });
      prisma.task.create.mockResolvedValue(taskRow({ categoryId: 2 }));

      await expect(
        service.create({ title: 'A', categoryId: 2 }),
      ).resolves.toMatchObject({ categoryId: 2 });
    });
  });

  describe('update', () => {
    it('records the completion time when a task is completed', async () => {
      prisma.task.findFirst.mockResolvedValue(taskRow());
      prisma.task.update.mockResolvedValue(taskRow({ status: 'COMPLETED' }));

      await service.update(1, { status: 'COMPLETED' });

      expect(prisma.task.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { status: 'COMPLETED', completedAt: ANY_DATE },
        include: TASK_INCLUDE,
      });
    });

    it('clears the completion time when a task is reopened', async () => {
      prisma.task.findFirst.mockResolvedValue(
        taskRow({ status: 'COMPLETED', completedAt: CREATED }),
      );
      prisma.task.update.mockResolvedValue(taskRow({ status: 'IN_PROGRESS' }));

      await service.update(1, { status: 'IN_PROGRESS' });

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'IN_PROGRESS', completedAt: null },
        }),
      );
    });

    it('leaves the completion time alone when the status does not change', async () => {
      prisma.task.findFirst.mockResolvedValue(taskRow());
      prisma.task.update.mockResolvedValue(taskRow({ title: 'New' }));

      await service.update(1, { title: 'New', status: 'PENDING' });

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { title: 'New', status: 'PENDING' } }),
      );
    });

    it('throws NotFoundException for a missing task', async () => {
      prisma.task.findFirst.mockResolvedValue(null);

      await expect(service.update(99, { title: 'A' })).rejects.toThrow(
        new NotFoundException('No task has id 99.'),
      );
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('rejects invalid input before reading the database', async () => {
      await expect(service.update(1, {})).rejects.toThrow(BadRequestException);
      expect(prisma.task.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('toggle', () => {
    it.each([
      ['PENDING', 'COMPLETED'],
      ['IN_PROGRESS', 'COMPLETED'],
    ])('completes a %s task', async (from, to) => {
      prisma.task.findFirst.mockResolvedValue(taskRow({ status: from }));
      prisma.task.update.mockResolvedValue(taskRow({ status: to }));

      await expect(service.toggle(1)).resolves.toMatchObject({ status: to });
      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: to, completedAt: ANY_DATE },
        }),
      );
    });

    it('reopens a completed task as pending', async () => {
      prisma.task.findFirst.mockResolvedValue(taskRow({ status: 'COMPLETED' }));
      prisma.task.update.mockResolvedValue(taskRow());

      await service.toggle(1);

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'PENDING', completedAt: null },
        }),
      );
    });
  });

  describe('remove and restore', () => {
    it('marks the task deleted and purges tasks deleted over a day earlier', async () => {
      prisma.task.findFirst.mockResolvedValue(taskRow());
      prisma.task.update.mockResolvedValue(taskRow({ deletedAt: new Date() }));

      await service.remove(1);

      const calls = prisma.task.update.mock.calls as unknown[][];
      const { data } = calls[0][0] as { data: { deletedAt: Date } };
      const expired = {
        deletedAt: {
          lt: new Date(data.deletedAt.getTime() - TRASH_RETENTION_MS),
        },
      };
      expect(prisma.subtask.deleteMany).toHaveBeenCalledWith({
        where: { task: expired },
      });
      expect(prisma.task.deleteMany).toHaveBeenCalledWith({ where: expired });
    });

    it('still reports the delete when removing old deleted tasks fails', async () => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation();
      prisma.task.findFirst.mockResolvedValue(taskRow());
      prisma.task.update.mockResolvedValue(taskRow({ deletedAt: new Date() }));
      prisma.$transaction.mockRejectedValue(new Error('database is locked'));

      await expect(service.remove(1)).resolves.toMatchObject({ id: 1 });
      expect(logError).toHaveBeenCalledWith(
        'Could not remove tasks deleted over a day ago.',
        expect.stringContaining('database is locked'),
      );
      logError.mockRestore();
    });

    it('cannot delete a task that is missing or already deleted', async () => {
      prisma.task.findFirst.mockResolvedValue(null);

      await expect(service.remove(5)).rejects.toThrow(NotFoundException);
    });

    it('restores a deleted task', async () => {
      prisma.task.findUnique.mockResolvedValue({ id: 1 });
      prisma.task.update.mockResolvedValue(taskRow());

      await expect(service.restore(1)).resolves.toMatchObject({ id: 1 });
      expect(prisma.task.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { deletedAt: null },
        include: TASK_INCLUDE,
      });
    });

    it('cannot restore a task that was purged', async () => {
      prisma.task.findUnique.mockResolvedValue(null);

      await expect(service.restore(1)).rejects.toThrow(
        new NotFoundException('No task has id 1.'),
      );
    });
  });

  describe('reorder', () => {
    it('numbers the tasks in the given order and returns every task', async () => {
      prisma.task.findMany
        .mockResolvedValueOnce([{ id: 2 }, { id: 1 }])
        .mockResolvedValueOnce([taskRow({ id: 2 }), taskRow({ id: 1 })]);

      const tasks = await service.reorder([2, 1]);

      expect(prisma.task.update).toHaveBeenNthCalledWith(1, {
        where: { id: 2 },
        data: { position: 0 },
      });
      expect(prisma.task.update).toHaveBeenNthCalledWith(2, {
        where: { id: 1 },
        data: { position: 1 },
      });
      expect(tasks.map((task) => task.id)).toEqual([2, 1]);
    });

    it('rejects an id that has no task', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 1 }]);

      await expect(service.reorder([1, 7])).rejects.toThrow(
        new NotFoundException('No task has id 7.'),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
