import { BadRequestException } from '@nestjs/common';
import type { CreateTodoInput, UpdateTodoInput } from '../graphql';

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 1000;

/** The fields stored for a new to-do. */
export interface TodoCreateData {
  title: string;
  description: string | null;
}

/** The fields changed by an update; a missing key means "leave it as it is". */
export interface TodoUpdateData {
  title?: string;
  description?: string | null;
  completed?: boolean;
}

function toTitle(value: string | null | undefined): string {
  const title = value?.trim() ?? '';

  if (title.length === 0) {
    throw new BadRequestException('Title must not be empty.');
  }
  if (title.length > TITLE_MAX_LENGTH) {
    throw new BadRequestException(
      `Title must be at most ${TITLE_MAX_LENGTH} characters.`,
    );
  }

  return title;
}

function toDescription(value: string | null | undefined): string | null {
  const description = value?.trim() ?? '';

  if (description.length > DESCRIPTION_MAX_LENGTH) {
    throw new BadRequestException(
      `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`,
    );
  }

  return description.length > 0 ? description : null;
}

export function validateCreateInput(
  input: Readonly<CreateTodoInput>,
): TodoCreateData {
  return {
    title: toTitle(input.title),
    description: toDescription(input.description),
  };
}

export function validateUpdateInput(
  input: Readonly<UpdateTodoInput>,
): TodoUpdateData {
  if (input.completed === null) {
    throw new BadRequestException('Completed must be true or false.');
  }

  const data: TodoUpdateData = {
    ...(input.title !== undefined ? { title: toTitle(input.title) } : {}),
    ...(input.description !== undefined
      ? { description: toDescription(input.description) }
      : {}),
    ...(input.completed !== undefined ? { completed: input.completed } : {}),
  };

  if (Object.keys(data).length === 0) {
    throw new BadRequestException('Send at least one field to update.');
  }

  return data;
}
