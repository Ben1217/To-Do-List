import { BadRequestException } from '@nestjs/common';
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  validateCreateInput,
  validateUpdateInput,
} from './todo.validation';

describe('validateCreateInput', () => {
  it('trims the title and description', () => {
    expect(
      validateCreateInput({ title: '  Buy milk  ', description: ' 2 litres ' }),
    ).toEqual({ title: 'Buy milk', description: '2 litres' });
  });

  it('stores a missing, null or blank description as null', () => {
    expect(validateCreateInput({ title: 'A' }).description).toBeNull();
    expect(
      validateCreateInput({ title: 'A', description: null }).description,
    ).toBeNull();
    expect(
      validateCreateInput({ title: 'A', description: '   ' }).description,
    ).toBeNull();
  });

  it('rejects a blank title', () => {
    expect(() => validateCreateInput({ title: '   ' })).toThrow(
      BadRequestException,
    );
  });

  it('accepts a title of exactly the maximum length', () => {
    const title = 'a'.repeat(TITLE_MAX_LENGTH);

    expect(validateCreateInput({ title }).title).toBe(title);
  });

  it('rejects a title longer than the maximum', () => {
    expect(() =>
      validateCreateInput({ title: 'a'.repeat(TITLE_MAX_LENGTH + 1) }),
    ).toThrow(BadRequestException);
  });

  it('rejects a description longer than the maximum', () => {
    expect(() =>
      validateCreateInput({
        title: 'A',
        description: 'a'.repeat(DESCRIPTION_MAX_LENGTH + 1),
      }),
    ).toThrow(BadRequestException);
  });

  it('does not modify the input it is given', () => {
    const input = Object.freeze({ title: '  Buy milk  ' });

    validateCreateInput(input);

    expect(input.title).toBe('  Buy milk  ');
  });
});

describe('validateUpdateInput', () => {
  it('keeps only the fields that were sent', () => {
    expect(validateUpdateInput({ completed: true })).toEqual({
      completed: true,
    });
  });

  it('trims a new title and description', () => {
    expect(
      validateUpdateInput({ title: ' Walk dog ', description: ' at 6 ' }),
    ).toEqual({ title: 'Walk dog', description: 'at 6' });
  });

  it('rejects a null or blank title', () => {
    expect(() => validateUpdateInput({ title: null })).toThrow(
      BadRequestException,
    );
    expect(() => validateUpdateInput({ title: '  ' })).toThrow(
      BadRequestException,
    );
  });

  it('clears the description when it is null or blank', () => {
    expect(validateUpdateInput({ description: null })).toEqual({
      description: null,
    });
    expect(validateUpdateInput({ description: '  ' })).toEqual({
      description: null,
    });
  });

  it('rejects a null completed flag', () => {
    expect(() => validateUpdateInput({ completed: null })).toThrow(
      BadRequestException,
    );
  });

  it('rejects an update that changes nothing', () => {
    expect(() => validateUpdateInput({})).toThrow(BadRequestException);
  });

  it('rejects a title or description longer than the maximum', () => {
    expect(() =>
      validateUpdateInput({ title: 'a'.repeat(TITLE_MAX_LENGTH + 1) }),
    ).toThrow(BadRequestException);
    expect(() =>
      validateUpdateInput({
        description: 'a'.repeat(DESCRIPTION_MAX_LENGTH + 1),
      }),
    ).toThrow(BadRequestException);
  });
});
