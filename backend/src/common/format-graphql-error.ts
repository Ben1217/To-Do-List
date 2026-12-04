import { unwrapResolverError } from '@apollo/server/errors';
import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

const INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';
const SERVER_ERROR_STATUS = 500;

const logger = new Logger('GraphQL');

function withCode(
  formatted: GraphQLFormattedError,
  message: string,
  code: string,
): GraphQLFormattedError {
  return {
    message,
    path: formatted.path,
    locations: formatted.locations,
    extensions: { code },
  };
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Apollo's formatError hook.
 *
 * - A client error (a 4xx HttpException) keeps its message and gets a code named
 *   after its HTTP status, such as NOT_FOUND or BAD_REQUEST.
 * - Apollo's own request errors (parse, validation, variables) pass through.
 * - Anything else is logged here and replaced with a generic message, so database
 *   and file-system details never reach the client.
 */
export function formatGraphQLError(
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const original = unwrapResolverError(error);

  if (
    original instanceof HttpException &&
    original.getStatus() < SERVER_ERROR_STATUS
  ) {
    const code = HttpStatus[original.getStatus()] ?? 'BAD_REQUEST';

    return withCode(formatted, original.message, code);
  }
  if (original instanceof GraphQLError) {
    return formatted;
  }

  logger.error(
    describeError(original),
    original instanceof Error ? original.stack : undefined,
  );

  return withCode(formatted, 'Internal server error', INTERNAL_SERVER_ERROR);
}
