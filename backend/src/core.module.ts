import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { APP_CONFIG, loadConfig } from './config/env.js';
import { DATABASE, type Database } from './db/database.js';
import { PgDatabase } from './db/database.js';

@Injectable()
class DatabaseShutdownHook implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.close().catch(() => undefined);
  }
}

@Global()
@Module({
  providers: [
    DatabaseShutdownHook,
    { provide: APP_CONFIG, useFactory: () => loadConfig() },
    {
      provide: DATABASE,
      inject: [APP_CONFIG],
      useFactory: (config: ReturnType<typeof loadConfig>) => new PgDatabase(config.databaseUrl, config.databaseSsl),
    },
  ],
  exports: [APP_CONFIG, DATABASE],
})
export class CoreModule {}
