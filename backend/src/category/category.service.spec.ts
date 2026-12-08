import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Category } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryService } from './category.service';

const CREATED = new Date('2026-12-01T09:00:00.000Z');

function categoryRow(overrides: Partial<Category> = {}): Category {
  return {
    id: 1,
    name: 'Work',
    color: 'PURPLE',
    createdAt: CREATED,
    updatedAt: CREATED,
    ...overrides,
  };
}

const uniqueViolation = (): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('CategoryService', () => {
  const prisma = {
    category: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    task: { updateMany: jest.fn() },
    taskTemplate: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: CategoryService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(CategoryService);
  });

  it('lists categories alphabetically, ignoring case', async () => {
    prisma.category.findMany.mockResolvedValue([
      categoryRow({ id: 1, name: 'Zoo' }),
      categoryRow({ id: 2, name: 'apple' }),
    ]);

    const names = (await service.findAll()).map((category) => category.name);

    expect(names).toEqual(['apple', 'Zoo']);
  });

  it('creates a category with a trimmed name and the default colour', async () => {
    prisma.category.findMany.mockResolvedValue([{ id: 1, name: 'Work' }]);
    prisma.category.create.mockResolvedValue(
      categoryRow({ id: 2, name: 'Home', color: 'BLUE' }),
    );

    await expect(service.create({ name: ' Home ' })).resolves.toMatchObject({
      name: 'Home',
      color: 'BLUE',
    });
    expect(prisma.category.create).toHaveBeenCalledWith({
      data: { name: 'Home', color: 'BLUE' },
    });
  });

  it('refuses a name that differs from an existing one only in case', async () => {
    prisma.category.findMany.mockResolvedValue([{ id: 1, name: 'Work' }]);

    await expect(service.create({ name: 'work' })).rejects.toThrow(
      new ConflictException('A category named "work" already exists.'),
    );
    expect(prisma.category.create).not.toHaveBeenCalled();
  });

  it('reports a clash caught by the unique index as a conflict', async () => {
    prisma.category.findMany.mockResolvedValue([]);
    prisma.category.create.mockRejectedValue(uniqueViolation());

    await expect(service.create({ name: 'Work' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('passes on other database errors unchanged', async () => {
    const failure = new Error('database is locked');
    prisma.category.findMany.mockResolvedValue([]);
    prisma.category.create.mockRejectedValue(failure);

    await expect(service.create({ name: 'Work' })).rejects.toBe(failure);
  });

  it.each([
    [{ name: '  ' }, 'Name must not be empty.'],
    [{ name: 'a'.repeat(41) }, 'Name must be at most 40 characters.'],
  ])('rejects invalid input %j', async (input, message) => {
    await expect(service.create(input)).rejects.toThrow(
      new BadRequestException(message),
    );
  });

  it('renames a category, allowing a change of case to its own name', async () => {
    prisma.category.findUnique.mockResolvedValue(categoryRow());
    prisma.category.findMany.mockResolvedValue([{ id: 1, name: 'Work' }]);
    prisma.category.update.mockResolvedValue(categoryRow({ name: 'WORK' }));

    await expect(service.update(1, { name: 'WORK' })).resolves.toMatchObject({
      name: 'WORK',
    });
    expect(prisma.category.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { name: 'WORK' },
    });
  });

  it('changes only the colour', async () => {
    prisma.category.findUnique.mockResolvedValue(categoryRow());
    prisma.category.findMany.mockResolvedValue([{ id: 1, name: 'Work' }]);
    prisma.category.update.mockResolvedValue(categoryRow({ color: 'GREEN' }));

    await service.update(1, { color: 'GREEN' });

    expect(prisma.category.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { color: 'GREEN' },
    });
  });

  it('refuses to rename a category to another category name', async () => {
    prisma.category.findUnique.mockResolvedValue(categoryRow());
    prisma.category.findMany.mockResolvedValue([
      { id: 1, name: 'Work' },
      { id: 2, name: 'Home' },
    ]);

    await expect(service.update(1, { name: 'home' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when updating or deleting a missing category', async () => {
    prisma.category.findUnique.mockResolvedValue(null);

    await expect(service.update(9, { name: 'X' })).rejects.toThrow(
      new NotFoundException('No category has id 9.'),
    );
    await expect(service.remove(9)).rejects.toThrow(NotFoundException);
  });

  it('keeps tasks and templates when their category is deleted', async () => {
    prisma.category.findUnique.mockResolvedValue(categoryRow());

    await expect(service.remove(1)).resolves.toMatchObject({ name: 'Work' });

    const uncategorize = {
      where: { categoryId: 1 },
      data: { categoryId: null },
    };
    expect(prisma.task.updateMany).toHaveBeenCalledWith(uncategorize);
    expect(prisma.taskTemplate.updateMany).toHaveBeenCalledWith(uncategorize);
    expect(prisma.category.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('fails loudly when the database holds an unknown colour', async () => {
    prisma.category.findMany.mockResolvedValue([
      categoryRow({ color: 'PLAID' }),
    ]);

    await expect(service.findAll()).rejects.toThrow(
      'Unexpected category color "PLAID" in the database.',
    );
  });
});
