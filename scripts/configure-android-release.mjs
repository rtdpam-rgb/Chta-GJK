import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const ANDROID_VERSION_CODE = 31600;
export const ANDROID_VERSION_NAME = '3.16.0';

export function configureGradleVersion(source, versionCode = ANDROID_VERSION_CODE, versionName = ANDROID_VERSION_NAME) {
  if (!Number.isInteger(versionCode) || versionCode < 1) throw new TypeError('versionCode must be a positive integer');
  if (typeof versionName !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(versionName)) throw new TypeError('versionName must be a semantic version');
  let codeMatches = 0;
  let nameMatches = 0;
  const updated = source
    .replace(/\bversionCode\s+\d+\b/g, () => { codeMatches++; return 'versionCode ' + versionCode; })
    .replace(/\bversionName\s+["'][^"']+["']/g, () => { nameMatches++; return 'versionName "' + versionName + '"'; });
  if (codeMatches !== 1 || nameMatches !== 1) {
    throw new Error('Expected exactly one Android versionCode and versionName in android/app/build.gradle; found ' + codeMatches + ' and ' + nameMatches + '.');
  }
  return updated;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const gradlePath = new URL('../android/app/build.gradle', import.meta.url);
  const original = await readFile(gradlePath, 'utf8');
  const updated = configureGradleVersion(original);
  await writeFile(gradlePath, updated, 'utf8');
  process.stdout.write('Configured Android version ' + ANDROID_VERSION_NAME + ' (versionCode ' + ANDROID_VERSION_CODE + ').\n');
}
