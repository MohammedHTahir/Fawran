import '../config/load-env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { RewardsService } from './rewards.service';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const rewards = app.get(RewardsService);
    const result = await rewards.expireDue();
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  process.stderr.write(`Rewards expiry failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
