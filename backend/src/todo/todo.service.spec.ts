import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Todo } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TodoService } from './todo.service';

const TODO: Todo = {
  id: 1,
  title: 'Buy milk',
  description: null,
  completed: false,
  createdAt: new Date('2026-12-01T09:00:00.000Z'),
  updatedAt: new Date('2026-12-01T09:00:00.000Z'),
};

const recordNotFound = (): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('No record was found', {
    code: 'P2025',
    clientVersion: 'test',
  });

describe('TodoService', () => {
  const prisma = {
    todo: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
  let service: TodoService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [TodoService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(TodoService);
  });

  it('lists to-dos newest first', async () => {
    prisma.todo.findMany.mockResolvedValue([TODO]);

    await expect(service.findAll()).resolves.toEqual([TODO]);
    expect(prisma.todo.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('finds one to-do by id', async () => {
    prisma.todo.findUnique.mockResolvedValue(TODO);

    await expect(service.findOne(1)).resolves.toEqual(TODO);
    expect(prisma.todo.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('returns null when no to-do has the id', async () => {
    prisma.todo.findUnique.mockResolvedValue(null);

    await expect(service.findOne(99)).resolves.toBeNull();
  });

  it('creates a to-do from the validated input', async () => {
    prisma.todo.create.mockResolvedValue(TODO);

    await expect(service.create({ title: '  Buy milk  ' })).resolves.toEqual(
      TODO,
    );
    expect(prisma.todo.create).toHaveBeenCalledWith({
      data: { title: 'Buy milk', description: null },
    });
  });

  it('rejects invalid input without touching the database', async () => {
    await expect(service.create({ title: '   ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.todo.create).not.toHaveBeenCalled();
  });

  it('updates only the fields that were sent', async () => {
    const done = { ...TODO, completed: true };
    prisma.todo.update.mockResolvedValue(done);

    await expect(service.update(1, { completed: true })).resolves.toEqual(done);
    expect(prisma.todo.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { completed: true },
    });
  });

  it('throws NotFoundException when updating a missing to-do', async () => {
    prisma.todo.update.mockRejectedValue(recordNotFound());

    await expect(service.update(99, { completed: true })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deletes a to-do and returns it', async () => {
    prisma.todo.delete.mockResolvedValue(TODO);

    await expect(service.remove(1)).resolves.toEqual(TODO);
    expect(prisma.todo.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('throws NotFoundException when deleting a missing to-do', async () => {
    prisma.todo.delete.mockRejectedValue(recordNotFound());

    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });

  it('passes on unexpected database errors unchanged', async () => {
    const failure = new Error('database is locked');
    prisma.todo.delete.mockRejectedValue(failure);

    await expect(service.remove(1)).rejects.toBe(failure);
  });
});
