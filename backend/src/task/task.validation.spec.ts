import { BadRequestException } from '@nestjs/common';
import {
  MAX_REORDER_IDS,
  MAX_SUBTASKS,
  TITLE_MAX_LENGTH,
  toDueDate,
  validateCreateTask,
  validateReorderIds,
  validateUpdateSubtask,
  validateUpdateTask,
} from './task.validation';

describe('validateCreateTask', () => {
  it('trims text and fills in the defaults', () => {
    expect(validateCreateTask({ title: '  Buy milk ' })).toEqual({
      title: 'Buy milk',
      description: null,
      status: 'PENDING',
      priority: 'MEDIUM',
      dueDate: null,
      categoryId: null,
      subtasks: [],
    });
  });

  it('keeps every field it was given', () => {
    expect(
      validateCreateTask({
        title: 'Plan trip',
        description: ' Book hotel ',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        dueDate: '2026-12-24',
        categoryId: 3,
        subtasks: [' Flights ', 'Hotel'],
      }),
    ).toEqual({
      title: 'Plan trip',
      description: 'Book hotel',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: '2026-12-24',
      categoryId: 3,
      subtasks: ['Flights', 'Hotel'],
    });
  });

  it('treats null optional fields as their defaults', () => {
    const data = validateCreateTask({
      title: 'A',
      status: null,
      priority: null,
      dueDate: null,
      categoryId: null,
      subtasks: null,
    });

    expect(data).toMatchObject({
      status: 'PENDING',
      priority: 'MEDIUM',
      dueDate: null,
      categoryId: null,
      subtasks: [],
    });
  });

  it.each([
    [{ title: ' ' }, 'Title must not be empty.'],
    [
      { title: 'a'.repeat(TITLE_MAX_LENGTH + 1) },
      `Title must be at most ${TITLE_MAX_LENGTH} characters.`,
    ],
    [
      { title: 'A', dueDate: '2026-02-30' },
      'Due date must be a calendar day written YYYY-MM-DD.',
    ],
    [
      {
        title: 'A',
        subtasks: Array.from({ length: MAX_SUBTASKS + 1 }, () => 's'),
      },
      `Add at most ${MAX_SUBTASKS} subtasks.`,
    ],
    [{ title: 'A', subtasks: ['ok', ''] }, 'Subtask must not be empty.'],
  ])('rejects %j', (input, message) => {
    expect(() => validateCreateTask(input)).toThrow(
      new BadRequestException(message),
    );
  });
});

describe('validateUpdateTask', () => {
  it('returns only the fields that were sent', () => {
    expect(validateUpdateTask({ priority: 'LOW' })).toEqual({
      priority: 'LOW',
    });
  });

  it('clears description, due date and category when null is sent', () => {
    expect(
      validateUpdateTask({
        description: null,
        dueDate: null,
        categoryId: null,
      }),
    ).toEqual({ description: null, dueDate: null, categoryId: null });
  });

  it('checks every field that was sent', () => {
    expect(
      validateUpdateTask({
        title: ' New ',
        status: 'COMPLETED',
        dueDate: '2027-01-01',
        categoryId: 2,
      }),
    ).toEqual({
      title: 'New',
      status: 'COMPLETED',
      dueDate: '2027-01-01',
      categoryId: 2,
    });
  });

  it.each([
    [{ title: null }, 'Title must not be empty.'],
    [
      { status: null },
      'Status must be one of PENDING, IN_PROGRESS, COMPLETED.',
    ],
    [{ priority: null }, 'Priority must be one of LOW, MEDIUM, HIGH.'],
    [{}, 'Send at least one field to update.'],
  ])('rejects %j', (input, message) => {
    expect(() => validateUpdateTask(input)).toThrow(
      new BadRequestException(message),
    );
  });
});

describe('validateUpdateSubtask', () => {
  it('returns the fields that were sent', () => {
    expect(validateUpdateSubtask({ title: ' Call ', completed: true })).toEqual(
      { title: 'Call', completed: true },
    );
  });

  it.each([
    [{ completed: null }, 'Completed must be true or false.'],
    [{ title: '' }, 'Subtask must not be empty.'],
    [{}, 'Send at least one field to update.'],
  ])('rejects %j', (input, message) => {
    expect(() => validateUpdateSubtask(input)).toThrow(
      new BadRequestException(message),
    );
  });
});

describe('validateReorderIds', () => {
  it('returns a copy of the ids in order', () => {
    const ids = [3, 1, 2];

    expect(validateReorderIds(ids)).toEqual([3, 1, 2]);
    expect(validateReorderIds(ids)).not.toBe(ids);
  });

  it.each([
    [[], 'Send at least one task id.'],
    [[1, 2, 1], 'Each task id may appear only once.'],
    [
      Array.from({ length: MAX_REORDER_IDS + 1 }, (_, index) => index),
      `Reorder at most ${MAX_REORDER_IDS} tasks at a time.`,
    ],
  ])('rejects %j', (ids, message) => {
    expect(() => validateReorderIds(ids)).toThrow(
      new BadRequestException(message),
    );
  });
});

describe('toDueDate', () => {
  it('passes a real date through and maps a missing one to null', () => {
    expect(toDueDate('2026-12-05')).toBe('2026-12-05');
    expect(toDueDate(undefined)).toBeNull();
  });
});
