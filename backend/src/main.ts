import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

const DEFAULT_PORT = 4000;
const DEFAULT_CORS_ORIGINS = 'http://localhost:3000';

function readPort(): number {
  const port = Number(process.env.PORT ?? DEFAULT_PORT);

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535.`);
  }

  return port;
}

function readCorsOrigins(): string[] {
  return (process.env.CORS_ORIGINS ?? DEFAULT_CORS_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

async function bootstrap(): Promise<void> {
  const port = readPort();
  const app = await NestFactory.create(AppModule);

  app.enableCors({ origin: readCorsOrigins() });
  app.enableShutdownHooks();
  await app.listen(port);

  Logger.log(
    `GraphQL API ready at http://localhost:${port}/graphql`,
    'Bootstrap',
  );
}

void bootstrap();
