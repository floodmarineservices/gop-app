// Runs once in GitHub Actions after `npx cap add android` / `npx cap add ios`.
// Adds what the GOP app needs to the generated native projects: deep links, push, version, permissions.
// Safe to run again (each change is only made if missing).
import fs from 'node:fs';

const DOMAIN = 'genuineoutboardparts.com';
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const VERSION = pkg.version;                    // shown to users, e.g. 2.0.0
const BUILD = process.env.BUILD_NUMBER || '200'; // must be higher than the old app's (1.0 = build 1)

function edit(file, fn) {
  if (!fs.existsSync(file)) { console.log('skip (missing):', file); return; }
  const before = fs.readFileSync(file, 'utf8'); const after = fn(before);
  if (after !== before) { fs.writeFileSync(file, after); console.log('updated:', file); }
}

// ---------- Android ----------
edit('android/app/src/main/AndroidManifest.xml', (x) => {
  if (!x.includes('android.permission.POST_NOTIFICATIONS'))
    x = x.replace('<application', '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application');
  if (!x.includes(`android:host="${DOMAIN}"`)) {
    const links = `
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${DOMAIN}" />
            </intent-filter>`;
    x = x.replace(/(<intent-filter>[\s\S]*?android\.intent\.category\.LAUNCHER[\s\S]*?<\/intent-filter>)/, `$1${links}`);
  }
  return x;
});
edit('android/app/build.gradle', (x) => x
  .replace(/versionCode \d+/, `versionCode ${BUILD}`)
  .replace(/versionName "[^"]*"/, `versionName "${VERSION}"`));

// ---------- iOS ----------
edit('ios/App/App.xcodeproj/project.pbxproj', (x) => x
  .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${VERSION};`)
  .replace(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g, 'IPHONEOS_DEPLOYMENT_TARGET = 15.0;') // Xcode 27: iOS 15+
  .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${BUILD};`)
  // The App Store app (id 6758353941) was made with this bundle ID; it must not change or v2 would be a new app.
  .replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, 'PRODUCT_BUNDLE_IDENTIFIER = "com.floodmarine.FMS---Yamaha-Parts-App";')
  .replace(/CODE_SIGN_ENTITLEMENTS = [^;]+;\n/g, '')
  .replace(/(INFOPLIST_FILE = App\/Info\.plist;)/g, '$1\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;'));
const ent = 'ios/App/App/App.entitlements';
if (fs.existsSync('ios/App/App')) {
  fs.writeFileSync(ent, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>aps-environment</key><string>production</string>
  <key>com.apple.developer.associated-domains</key><array><string>applinks:${DOMAIN}</string></array>
</dict></plist>
`);
  console.log('written:', ent);
}
edit('ios/App/App/Info.plist', (x) => {
  if (!x.includes('WKAppBoundDomains'))
    x = x.replace(/<dict>/, `<dict>\n\t<key>WKAppBoundDomains</key>\n\t<array><string>${DOMAIN}</string></array>`);
  if (!x.includes('UIBackgroundModes'))
    x = x.replace(/<dict>/, '<dict>\n\t<key>UIBackgroundModes</key>\n\t<array><string>remote-notification</string></array>');
  if (!x.includes('ITSAppUsesNonExemptEncryption'))
    x = x.replace(/<dict>/, '<dict>\n\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>');
  return x;
});
edit('ios/App/Podfile', (x) => x.replace(/platform :ios, '[0-9.]+'/, "platform :ios, '15.0'"));
console.log('bootstrap done', VERSION, BUILD);
