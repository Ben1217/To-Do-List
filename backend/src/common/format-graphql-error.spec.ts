import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';
import { formatGraphQLError } from './format-graphql-error';

const PATH = ['updateTodo'];
const LOCATIONS = [{ line: 1, column: 12 }];

/** Builds the pair Apollo hands to formatError when a resolver throws `thrown`. */
function resolverFailure(thrown: Error): [GraphQLFormattedError, GraphQLError] {
  const error = new GraphQLError(thrown.message, {
    path: PATH,
    originalError: thrown,
  });
  const formatted: GraphQLFormattedError = {
    message: thrown.message,
    path: PATH,
    locations: LOCATIONS,
    extensions: { code: 'INTERNAL_SERVER_ERROR', stacktrace: ['at secret.ts'] },
  };

  return [formatted, error];
}

describe('formatGraphQLError', () => {
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports a NotFoundException as NOT_FOUND with its message', () => {
    const [formatted, error] = resolverFailure(
      new NotFoundException('No to-do has id 7.'),
    );

    expect(formatGraphQLError(formatted, error)).toEqual({
      message: 'No to-do has id 7.',
      path: PATH,
      locations: LOCATIONS,
      extensions: { code: 'NOT_FOUND' },
    });
  });

  it('reports a BadRequestException as BAD_REQUEST with its message', () => {
    const [formatted, error] = resolverFailure(
      new BadRequestException('Title must not be empty.'),
    );

    expect(formatGraphQLError(formatted, error)).toMatchObject({
      message: 'Title must not be empty.',
      extensions: { code: 'BAD_REQUEST' },
    });
  });

  it('hides the details of an unexpected error and logs them', () => {
    const [formatted, error] = resolverFailure(
      new Error('SQLITE_BUSY: database file C:/data/dev.db is locked'),
    );

    const result = formatGraphQLError(formatted, error);

    expect(result).toEqual({
      message: 'Internal server error',
      path: PATH,
      locations: LOCATIONS,
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining('SQLITE_BUSY'),
      expect.any(String),
    );
  });

  it('hides the details of a server-side HttpException', () => {
    const [formatted, error] = resolverFailure(
      new InternalServerErrorException('connection string is wrong'),
    );

    expect(formatGraphQLError(formatted, error)).toMatchObject({
      message: 'Internal server error',
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });

  it("passes Apollo's own request errors through unchanged", () => {
    const formatted: GraphQLFormattedError = {
      message: 'Cannot query field "nope" on type "Query".',
      locations: LOCATIONS,
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    };
    const error = new GraphQLError(formatted.message, {
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    });

    expect(formatGraphQLError(formatted, error)).toBe(formatted);
    expect(logError).not.toHaveBeenCalled();
  });
});
