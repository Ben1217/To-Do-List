import { TEST_DATABASE_URL } from './test-database';

// Runs before each e2e test file, so PrismaService connects to the test database.
process.env.DATABASE_URL = TEST_DATABASE_URL;
// Jest sets NODE_ENV=test, which hides Apollo's development-only behaviour (such
// as stack traces in error responses). Run the app as `npm run start:dev` does.
process.env.NODE_ENV = 'development';
