import { BadRequestException } from '@nestjs/common';
import {
  isCalendarDate,
  oneOf,
  optionalText,
  requiredText,
  storedValue,
  textList,
} from './validation';

describe('requiredText', () => {
  it('trims the text', () => {
    expect(requiredText('  Buy milk  ', 'Title', 10)).toBe('Buy milk');
  });

  it.each([undefined, null, '', '   '])('rejects %p as empty', (value) => {
    expect(() => requiredText(value, 'Title', 10)).toThrow(
      new BadRequestException('Title must not be empty.'),
    );
  });

  it('accepts exactly the maximum length and rejects one more', () => {
    expect(requiredText('a'.repeat(5), 'Title', 5)).toHaveLength(5);
    expect(() => requiredText('a'.repeat(6), 'Title', 5)).toThrow(
      new BadRequestException('Title must be at most 5 characters.'),
    );
  });
});

describe('optionalText', () => {
  it('trims the text', () => {
    expect(optionalText(' 2 litres ', 'Description', 20)).toBe('2 litres');
  });

  it.each([undefined, null, '', '   '])('stores %p as null', (value) => {
    expect(optionalText(value, 'Description', 20)).toBeNull();
  });

  it('rejects text over the maximum length', () => {
    expect(() => optionalText('abcdef', 'Description', 5)).toThrow(
      new BadRequestException('Description must be at most 5 characters.'),
    );
  });
});

describe('oneOf', () => {
  const COLORS = ['RED', 'BLUE'] as const;

  it('returns an allowed value', () => {
    expect(oneOf('BLUE', COLORS, 'Color')).toBe('BLUE');
  });

  it.each([null, undefined, 'GREEN', 3])('rejects %p', (value) => {
    expect(() => oneOf(value, COLORS, 'Color')).toThrow(
      new BadRequestException('Color must be one of RED, BLUE.'),
    );
  });
});

describe('storedValue', () => {
  it('returns a known value and fails loudly on corrupt data', () => {
    expect(storedValue('RED', ['RED'] as const, 'color')).toBe('RED');
    expect(() => storedValue('PLAID', ['RED'] as const, 'color')).toThrow(
      'Unexpected color "PLAID" in the database.',
    );
  });
});

describe('isCalendarDate', () => {
  it.each(['2026-12-05', '2028-02-29', '1999-01-01'])('accepts %s', (date) => {
    expect(isCalendarDate(date)).toBe(true);
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-5', '05/12/2026', ''])(
    'rejects %p',
    (date) => {
      expect(isCalendarDate(date)).toBe(false);
    },
  );
});

describe('textList', () => {
  it('trims every item and treats a missing list as empty', () => {
    expect(textList([' a ', 'b'], 'Subtask', 5, 3)).toEqual(['a', 'b']);
    expect(textList(undefined, 'Subtask', 5, 3)).toEqual([]);
    expect(textList(null, 'Subtask', 5, 3)).toEqual([]);
  });

  it('rejects too many items or an invalid item', () => {
    expect(() => textList(['a', 'b', 'c', 'd'], 'Subtask', 5, 3)).toThrow(
      new BadRequestException('Add at most 3 subtasks.'),
    );
    expect(() => textList(['a', ' '], 'Subtask', 5, 3)).toThrow(
      new BadRequestException('Subtask must not be empty.'),
    );
  });
});
