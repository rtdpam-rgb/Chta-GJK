import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { configureAndroidBranding } from '../scripts/configure-android-branding.mjs';

test('writes Chta GJK adaptive launcher icon and native splash resources', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'chta-android-brand-'));
  const main = path.join(root, 'app', 'src', 'main');
  const values = path.join(main, 'res', 'values');
  await mkdir(values, { recursive: true });
  await writeFile(path.join(values, 'styles.xml'), '<resources><style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen"><item name="android:background">@drawable/splash</item></style></resources>');
  await writeFile(path.join(values, 'strings.xml'), '<resources><string name="app_name">Old Name</string></resources>');
  await writeFile(path.join(values, 'colors.xml'), '<resources><color name="colorPrimary">#fff</color></resources>');
  try {
    const result = await configureAndroidBranding(root);
    assert.equal(result.appName, 'Chta GJK');
    const styles = await readFile(path.join(values, 'styles.xml'), 'utf8');
    assert.match(styles, /windowSplashScreenBackground/);
    assert.match(styles, /@drawable\/chta_splash_icon/);
    const strings = await readFile(path.join(values, 'strings.xml'), 'utf8');
    assert.match(strings, /<string name="app_name">Chta GJK<\/string>/);
    const colors = await readFile(path.join(values, 'colors.xml'), 'utf8');
    assert.match(colors, /colorPrimary/);
    assert.match(colors, /chta_icon_background/);
    const icon = await readFile(path.join(main, 'res', 'mipmap-anydpi-v26', 'ic_launcher.xml'), 'utf8');
    assert.match(icon, /adaptive-icon/);
    await readFile(path.join(main, 'res', 'drawable', 'ic_launcher_foreground.xml'), 'utf8');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('fails clearly when the generated splash theme cannot be identified', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'chta-android-brand-invalid-'));
  const values = path.join(root, 'app', 'src', 'main', 'res', 'values');
  await mkdir(values, { recursive: true });
  await writeFile(path.join(values, 'styles.xml'), '<resources><style name="AppTheme">default</style></resources>');
  await writeFile(path.join(values, 'strings.xml'), '<resources></resources>');
  try {
    await assert.rejects(configureAndroidBranding(root), /Could not find AppTheme.NoActionBarLaunch/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
