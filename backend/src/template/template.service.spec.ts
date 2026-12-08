import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type TaskTemplate } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TemplateService } from './template.service';

const CREATED = new Date('2026-12-01T09:00:00.000Z');

function templateRow(overrides: Partial<TaskTemplate> = {}): TaskTemplate {
  return {
    id: 1,
    name: 'Weekly review',
    title: 'Review the week',
    description: null,
    priority: 'MEDIUM',
    categoryId: null,
    subtasks: '["Clear inbox","Plan next week"]',
    createdAt: CREATED,
    updatedAt: CREATED,
    ...overrides,
  };
}

describe('TemplateService', () => {
  const prisma = {
    taskTemplate: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    category: { findUnique: jest.fn() },
  };
  let service: TemplateService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        TemplateService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(TemplateService);
  });

  it('lists templates by name with their steps as a list', async () => {
    prisma.taskTemplate.findMany.mockResolvedValue([
      templateRow({ id: 1, name: 'Weekly review' }),
      templateRow({ id: 2, name: 'chores', subtasks: '[]' }),
    ]);

    const templates = await service.findAll();

    expect(templates.map((template) => template.name)).toEqual([
      'chores',
      'Weekly review',
    ]);
    expect(templates[1].subtasks).toEqual(['Clear inbox', 'Plan next week']);
  });

  it('stores the steps as JSON and fills in the default priority', async () => {
    prisma.taskTemplate.findMany.mockResolvedValue([]);
    prisma.taskTemplate.create.mockResolvedValue(templateRow());

    await service.create({
      name: ' Weekly review ',
      title: 'Review the week',
      subtasks: ['Clear inbox', 'Plan next week'],
    });

    expect(prisma.taskTemplate.create).toHaveBeenCalledWith({
      data: {
        name: 'Weekly review',
        title: 'Review the week',
        description: null,
        priority: 'MEDIUM',
        categoryId: null,
        subtasks: '["Clear inbox","Plan next week"]',
      },
    });
  });

  it('refuses a name already used by another template', async () => {
    prisma.taskTemplate.findMany.mockResolvedValue([
      { id: 1, name: 'Weekly review' },
    ]);

    await expect(
      service.create({ name: 'WEEKLY REVIEW', title: 'X' }),
    ).rejects.toThrow(
      new ConflictException('A template named "WEEKLY REVIEW" already exists.'),
    );
  });

  it('reports a clash caught by the unique index as a conflict', async () => {
    prisma.taskTemplate.findMany.mockResolvedValue([]);
    prisma.taskTemplate.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.create({ name: 'A', title: 'B' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('passes on other database errors unchanged', async () => {
    const failure = new Error('disk full');
    prisma.taskTemplate.findMany.mockResolvedValue([]);
    prisma.taskTemplate.create.mockRejectedValue(failure);

    await expect(service.create({ name: 'A', title: 'B' })).rejects.toBe(
      failure,
    );
  });

  it('rejects an unknown category and invalid input', async () => {
    prisma.category.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ name: 'A', title: 'B', categoryId: 4 }),
    ).rejects.toThrow(new BadRequestException('No category has id 4.'));
    await expect(service.create({ name: 'A', title: ' ' })).rejects.toThrow(
      new BadRequestException('Title must not be empty.'),
    );
  });

  it('deletes a template and returns it', async () => {
    prisma.taskTemplate.findUnique.mockResolvedValue(templateRow());

    await expect(service.remove(1)).resolves.toMatchObject({ id: 1 });
    expect(prisma.taskTemplate.delete).toHaveBeenCalledWith({
      where: { id: 1 },
    });
  });

  it('throws NotFoundException when deleting a missing template', async () => {
    prisma.taskTemplate.findUnique.mockResolvedValue(null);

    await expect(service.remove(3)).rejects.toThrow(
      new NotFoundException('No template has id 3.'),
    );
  });

  it('fails loudly when stored steps are corrupt', async () => {
    prisma.taskTemplate.findMany.mockResolvedValue([
      templateRow({ subtasks: '{"not":"a list"}' }),
    ]);

    await expect(service.findAll()).rejects.toThrow(
      'Unexpected template subtasks in the database.',
    );
  });
});
