import { GraphQLDefinitionsFactory } from '@nestjs/graphql';
import { join } from 'node:path';

// Schema-first: the .graphql files are the source of truth, and the
// TypeScript types in src/graphql.ts are generated from them.
// Run `npm run generate:typings` after changing any .graphql file.
const definitionsFactory = new GraphQLDefinitionsFactory();

void definitionsFactory.generate({
  typePaths: ['./src/**/*.graphql'],
  path: join(process.cwd(), 'src/graphql.ts'),
  outputAs: 'interface',
  defaultScalarType: 'unknown',
  customScalarTypeMapping: {
    DateTime: 'Date',
  },
});
