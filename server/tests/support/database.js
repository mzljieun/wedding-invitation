import * as sqliteModule from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function createTestDatabase(seed = 'seed.sql') {
  const Database = sqliteModule.Database ?? sqliteModule.DatabaseSync;
  const sqlite = new Database(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  sqlite.exec(readFileSync(new URL('../../migrations/0001_initial.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL(`../../fixtures/${seed}`, import.meta.url), 'utf8'));

  // Execute the production SQL against SQLite, adapting only D1's method shape.
  function prepare(sql, values = []) {
    return {
      bind: (...parameters) => prepare(sql, parameters),
      execute: () => ({ success: true, results: sqlite.prepare(sql).all(...values) }),
    };
  }

  return {
    sqlite,
    env: {
      DB: {
        prepare,
        async batch(statements) {
          sqlite.exec('BEGIN');
          try {
            const results = statements.map(statement => statement.execute());
            sqlite.exec('COMMIT');
            return results;
          } catch (error) {
            sqlite.exec('ROLLBACK');
            throw error;
          }
        },
      },
      ALLOWED_ORIGINS: 'http://127.0.0.1:4199',
    },
    publish: () => sqlite.exec("UPDATE publication_settings SET status = 'published', version = version + 1 WHERE id = 'main'"),
    close: () => sqlite.close(),
  };
}
