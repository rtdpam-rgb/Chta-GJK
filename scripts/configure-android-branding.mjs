import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_NAME = 'Chta GJK';

const foreground = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="512" android:viewportHeight="512">
    <path android:fillColor="#805EFF" android:pathData="M256,76 C282,178 334,230 436,256 C334,282 282,334 256,436 C230,334 178,282 76,256 C178,230 230,178 256,76 Z" />
    <path android:fillColor="#FBFAFF" android:pathData="M256,190 C266,230 282,246 322,256 C282,266 266,282 256,322 C246,282 230,266 190,256 C230,246 246,230 256,190 Z" />
    <path android:fillColor="#42DCEB" android:pathData="M389,111a17,17 0,1 0,0.1 0z" />
</vector>`;

const legacyIcon = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="512" android:viewportHeight="512">
    <path android:fillColor="#242044" android:pathData="M0,0h512v512h-512z" />
    <path android:fillColor="#805EFF" android:pathData="M256,76 C282,178 334,230 436,256 C334,282 282,334 256,436 C230,334 178,282 76,256 C178,230 230,178 256,76 Z" />
    <path android:fillColor="#FBFAFF" android:pathData="M256,190 C266,230 282,246 322,256 C282,266 266,282 256,322 C246,282 230,266 190,256 C230,246 246,230 256,190 Z" />
    <path android:fillColor="#42DCEB" android:pathData="M389,111a17,17 0,1 0,0.1 0z" />
</vector>`;

const splashIcon = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="128dp" android:height="128dp" android:viewportWidth="512" android:viewportHeight="512">
    <path android:fillColor="#B39AFF" android:pathData="M256,76 C282,178 334,230 436,256 C334,282 282,334 256,436 C230,334 178,282 76,256 C178,230 230,178 256,76 Z" />
    <path android:fillColor="#FBFAFF" android:pathData="M256,190 C266,230 282,246 322,256 C282,266 266,282 256,322 C246,282 230,266 190,256 C230,246 246,230 256,190 Z" />
</vector>`;

const adaptiveIcon = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/chta_icon_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>`;

export async function configureAndroidBranding(androidRoot) {
  const appRoot = path.join(androidRoot, 'app', 'src', 'main');
  const valuesDir = path.join(appRoot, 'res', 'values');
  const drawableDir = path.join(appRoot, 'res', 'drawable');
  const mipmapDir = path.join(appRoot, 'res', 'mipmap-anydpi-v26');
  const legacyMipmapDir = path.join(appRoot, 'res', 'mipmap-anydpi');
  for (const dir of [valuesDir, drawableDir, mipmapDir, legacyMipmapDir]) await mkdir(dir, { recursive: true });

  const stylesPath = path.join(valuesDir, 'styles.xml');
  let styles = await readFile(stylesPath, 'utf8');
  const launchStyle = /(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)[\s\S]*?(<\/style>)/;
  if (!launchStyle.test(styles)) throw new Error('Could not find AppTheme.NoActionBarLaunch in generated styles.xml; refusing to apply a partial splash theme.');
  styles = styles.replace(launchStyle, '$1\n        <item name="android:windowSplashScreenBackground">#0B0B19</item>\n        <item name="android:windowSplashScreenAnimatedIcon">@drawable/chta_splash_icon</item>\n        <item name="android:windowSplashScreenAnimationDuration">400</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    $2');
  await writeFile(stylesPath, styles, 'utf8');

  const stringsPath = path.join(valuesDir, 'strings.xml');
  let strings = await readFile(stringsPath, 'utf8');
  if (/<string name="app_name">[\s\S]*?<\/string>/.test(strings)) {
    strings = strings.replace(/<string name="app_name">[\s\S]*?<\/string>/, '<string name="app_name">Chta GJK</string>');
  } else if (strings.includes('</resources>')) {
    strings = strings.replace('</resources>', '    <string name="app_name">Chta GJK</string>\n</resources>');
  } else {
    throw new Error('Could not locate resources closing tag in strings.xml.');
  }
  await writeFile(stringsPath, strings, 'utf8');

  const colorsPath = path.join(valuesDir, 'colors.xml');
  let colors;
  try {
    colors = await readFile(colorsPath, 'utf8');
  } catch {
    colors = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
  }
  const iconBackground = /<color name="chta_icon_background">[\s\S]*?<\/color>/;
  if (iconBackground.test(colors)) {
    colors = colors.replace(iconBackground, '<color name="chta_icon_background">#0B0B19</color>');
  } else {
    colors = colors.replace('</resources>', '    <color name="chta_icon_background">#0B0B19</color>\n</resources>');
  }
  await writeFile(colorsPath, colors, 'utf8');
  await writeFile(path.join(drawableDir, 'ic_launcher_foreground.xml'), foreground, 'utf8');
  await writeFile(path.join(drawableDir, 'chta_splash_icon.xml'), splashIcon, 'utf8');
  await writeFile(path.join(mipmapDir, 'ic_launcher.xml'), adaptiveIcon, 'utf8');
  await writeFile(path.join(mipmapDir, 'ic_launcher_round.xml'), adaptiveIcon, 'utf8');
  await writeFile(path.join(legacyMipmapDir, 'ic_launcher.xml'), legacyIcon, 'utf8');
  await writeFile(path.join(legacyMipmapDir, 'ic_launcher_round.xml'), legacyIcon, 'utf8');
  return { appName: APP_NAME, resources: 7 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await configureAndroidBranding(path.join(ROOT, 'android'));
  process.stdout.write(`Configured native Android icon and splash branding for ${result.appName}.\\n`);
}
