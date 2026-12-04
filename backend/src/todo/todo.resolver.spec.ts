import { Test } from '@nestjs/testing';
import type { Todo } from '../generated/prisma/client';
import { TodoResolver } from './todo.resolver';
import { TodoService } from './todo.service';

const TODO: Todo = {
  id: 1,
  title: 'Buy milk',
  description: null,
  completed: false,
  createdAt: new Date('2026-12-01T09:00:00.000Z'),
  updatedAt: new Date('2026-12-01T09:00:00.000Z'),
};

describe('TodoResolver', () => {
  const service = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  let resolver: TodoResolver;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [TodoResolver, { provide: TodoService, useValue: service }],
    }).compile();
    resolver = moduleRef.get(TodoResolver);
  });

  it('todos returns every to-do from the service', async () => {
    service.findAll.mockResolvedValue([TODO]);

    await expect(resolver.todos()).resolves.toEqual([TODO]);
  });

  it('todo returns one to-do by id', async () => {
    service.findOne.mockResolvedValue(TODO);

    await expect(resolver.todo(1)).resolves.toEqual(TODO);
    expect(service.findOne).toHaveBeenCalledWith(1);
  });

  it('createTodo passes the input to the service', async () => {
    service.create.mockResolvedValue(TODO);

    await expect(resolver.createTodo({ title: 'Buy milk' })).resolves.toEqual(
      TODO,
    );
    expect(service.create).toHaveBeenCalledWith({ title: 'Buy milk' });
  });

  it('updateTodo passes the id and input to the service', async () => {
    service.update.mockResolvedValue({ ...TODO, completed: true });

    await resolver.updateTodo(1, { completed: true });

    expect(service.update).toHaveBeenCalledWith(1, { completed: true });
  });

  it('deleteTodo passes the id to the service', async () => {
    service.remove.mockResolvedValue(TODO);

    await expect(resolver.deleteTodo(1)).resolves.toEqual(TODO);
    expect(service.remove).toHaveBeenCalledWith(1);
  });
});
