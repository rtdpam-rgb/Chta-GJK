import test from 'node:test';
import assert from 'node:assert/strict';
import { configureGradleVersion, ANDROID_VERSION_CODE, ANDROID_VERSION_NAME } from '../scripts/configure-android-release.mjs';

test('configures the generated Android Gradle version', () => {
  const input = 'android { defaultConfig { applicationId "com.chtagjk.app" versionCode 1 versionName "1.0" } }';
  const output = configureGradleVersion(input);
  assert.match(output, new RegExp('versionCode ' + ANDROID_VERSION_CODE));
  assert.match(output, new RegExp('versionName "' + ANDROID_VERSION_NAME.replaceAll('.', '\\.') + '"'));
});

test('fails rather than silently skipping an unexpected Gradle template', () => {
  assert.throws(() => configureGradleVersion('android { defaultConfig { versionCode 1 } }'), /Expected exactly one/);
});

test('rejects invalid version values', () => {
  assert.throws(() => configureGradleVersion('versionCode 1 versionName "1.0.0"', 0), /positive integer/);
  assert.throws(() => configureGradleVersion('versionCode 1 versionName "1.0.0"', 1, 'latest'), /semantic version/);
});
