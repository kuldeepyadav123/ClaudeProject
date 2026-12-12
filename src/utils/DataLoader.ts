import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.join(__dirname, '..', 'data');

/** Loads test data from src/data/<name>.json. */
export class DataLoader {
  static load<T = Record<string, unknown>>(name: string): T {
    const file = path.join(dataDir, `${name}.json`);
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
  }

  /**
   * The app keeps its database between runs, so values that must be unique
   * (ISBNs, emails) get a run-specific suffix.
   */
  static unique(value: string): string {
    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    return value.includes('@') ? value.replace('@', `+${suffix}@`) : `${value}-${suffix}`;
  }
}
