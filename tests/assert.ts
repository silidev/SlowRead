import { expect } from 'vitest';

export interface TestLocation {
  readonly testName: string;
  readonly filePath: string;
}

export function resolveFilePath(metaUrl: string): string {
  const withoutScheme = metaUrl.replace(/^file:\/\/\/?/, '');
  return decodeURIComponent(withoutScheme);
}

export function assertEquals<T>(actual: T, expected: T, location: TestLocation): void {
  const fileName = location.filePath.split(/[\\/]/).pop() ?? location.filePath;
  try {
    expect(actual).toStrictEqual(expected);
  } catch (error) {
    const details = [
      `Assertion failed in ${location.testName}`,
      `File: ${fileName}`,
      `Path: ${location.filePath}`,
      `Expected: ${JSON.stringify(expected)}`,
      `Actual:   ${JSON.stringify(actual)}`,
    ].join('\n');
    console.error(details);
    throw new Error(details, { cause: error });
  }
}
