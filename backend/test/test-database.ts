import { join } from 'node:path';

/** The e2e tests run against their own SQLite file, never the dev database. */
export const TEST_DATABASE_FILE = join(__dirname, 'e2e.db');
export const TEST_DATABASE_URL = 'file:./test/e2e.db';
