import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { DateTimeResolver, LocalDateResolver } from 'graphql-scalars';
import { join } from 'node:path';
import { formatGraphQLError } from './common/format-graphql-error';
import { CategoryModule } from './category/category.module';
import { PrismaModule } from './prisma/prisma.module';
import { TaskModule } from './task/task.module';
import { TemplateModule } from './template/template.module';

const isProduction = process.env.NODE_ENV === 'production';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      // Schema first: the API is defined by the .graphql files next to each resolver.
      typePaths: [join(__dirname, '**/*.graphql')],
      resolvers: { DateTime: DateTimeResolver, LocalDate: LocalDateResolver },
      // Our formatter maps every client HttpException (404 included) to a code
      // and hides unexpected errors; the driver's built-in mapping is narrower.
      autoTransformHttpErrors: false,
      formatError: formatGraphQLError,
      // Stack traces carry server file paths; errors are logged server-side instead.
      includeStacktraceInErrorResponses: false,
      playground: false,
      // Apollo Sandbox at /graphql while developing; no landing page in production.
      plugins: isProduction
        ? []
        : [ApolloServerPluginLandingPageLocalDefault()],
    }),
    PrismaModule,
    TaskModule,
    CategoryModule,
    TemplateModule,
  ],
})
export class AppModule {}
