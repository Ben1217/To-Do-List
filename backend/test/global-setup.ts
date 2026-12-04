import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { TEST_DATABASE_FILE, TEST_DATABASE_URL } from './test-database';

/** Recreates the e2e database from the committed migrations before the suite runs. */
export default function globalSetup(): void {
  rmSync(TEST_DATABASE_FILE, { force: true });
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
