import { describe, expect, it } from 'vitest';
import { assertSafeTestDatabaseUrl, extractDatabaseName } from '../helpers/test-db';

describe('Test Infrastructure: Database Safety Guard', () => {
  it('accepts database URLs whose database name contains "test"', () => {
    expect(extractDatabaseName('postgresql://postgres:@localhost:5432/it_asset_test?schema=public')).toBe(
      'it_asset_test'
    );
    expect(
      assertSafeTestDatabaseUrl('postgresql://postgres:@localhost:5432/it_asset_test?schema=public')
    ).toContain('it_asset_test');
  });

  it('refuses development/production database names lacking "test"', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgresql://postgres:@localhost:5432/it_asset_db?schema=public')
    ).toThrowError(/REFUSING TO RUN TESTS/);

    expect(() =>
      assertSafeTestDatabaseUrl('postgresql://postgres:@localhost:5432/production_db?schema=test')
    ).toThrowError(/REFUSING TO RUN TESTS/);

    expect(() => assertSafeTestDatabaseUrl('')).toThrowError(/REFUSING TO RUN TESTS/);
  });
});
