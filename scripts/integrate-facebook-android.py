#!/usr/bin/env python3
"""Patch Bubblewrap's freshly generated TWA project with Facebook Login."""
from html import escape
import os
from pathlib import Path
import re
import sys

root = Path.cwd()
app_id = os.environ.get("FACEBOOK_APP_ID", "").strip()
client_token = os.environ.get("FACEBOOK_CLIENT_TOKEN", "").strip()
if not app_id or not app_id.isdigit():
    sys.exit("FACEBOOK_APP_ID must be a numeric Meta app id")
if not client_token:
    sys.exit("Missing GitHub Actions secret FACEBOOK_CLIENT_TOKEN (Meta App Settings → Advanced → Client Token)")

manifest_path = root / "app/src/main/AndroidManifest.xml"
gradle_path = root / "app/build.gradle"
values_dir = root / "app/src/main/res/values"
java_dir = root / "app/src/main/java/vn/timtho/app"
if not manifest_path.is_file() or not gradle_path.is_file():
    sys.exit("Bubblewrap output is missing app/src/main/AndroidManifest.xml or app/build.gradle")
manifest = manifest_path.read_text(encoding="utf-8")
if "com.facebook.katana" not in manifest:
    packages = '<package android:name="com.facebook.katana" /><package android:name="com.facebook.lite" />'
    if "</queries>" in manifest:
        manifest = manifest.replace("</queries>", packages + "</queries>", 1)
    else:
        manifest = manifest.replace("<application", "<queries>" + packages + "</queries>\n    <application", 1)
    manifest_path.write_text(manifest, encoding="utf-8")
gradle = gradle_path.read_text(encoding="utf-8")

dependency = "implementation 'com.facebook.android:facebook-login:latest.release'"
if dependency not in gradle:
    gradle, count = re.subn(r"(dependencies\s*\{)", r"\1\n    " + dependency, gradle, count=1)
    if count != 1:
        sys.exit("Could not add Facebook Login SDK to generated app/build.gradle")
    gradle_path.write_text(gradle, encoding="utf-8")

location_dependency = "implementation 'com.google.android.gms:play-services-location:21.4.0'"
if location_dependency not in gradle:
    gradle, count = re.subn(r"(dependencies\s*\{)", r"\1\n    " + location_dependency, gradle, count=1)
    if count != 1:
        sys.exit("Could not add location settings SDK to app/build.gradle")
    gradle_path.write_text(gradle, encoding="utf-8")

values_dir.mkdir(parents=True, exist_ok=True)
(values_dir / "facebook.xml").write_text(
    "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n"
    f"    <string name=\"facebook_app_id\">{escape(app_id)}</string>\n"
    f"    <string name=\"fb_login_protocol_scheme\">fb{escape(app_id)}</string>\n"
    f"    <string name=\"facebook_client_token\">{escape(client_token)}</string>\n"
    "</resources>\n",
    encoding="utf-8",
)

facebook_components = '''
        <meta-data android:name="com.facebook.sdk.ApplicationId" android:value="@string/facebook_app_id" />
        <meta-data android:name="com.facebook.sdk.ClientToken" android:value="@string/facebook_client_token" />
        <meta-data android:name="com.facebook.sdk.AutoLogAppEventsEnabled" android:value="false" />
        <meta-data android:name="com.facebook.sdk.AdvertiserIDCollectionEnabled" android:value="false" />
        <activity android:name="vn.timtho.app.LocationSettingsActivity" android:exported="true" android:theme="@android:style/Theme.Translucent.NoTitleBar">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="timtho" android:host="location-settings" />
            </intent-filter>
        </activity>
        <activity android:name="com.facebook.FacebookActivity" android:configChanges="keyboard|keyboardHidden|screenLayout|screenSize|orientation" android:label="@string/launcherName" />
        <activity android:name="com.facebook.CustomTabActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="@string/fb_login_protocol_scheme" />
            </intent-filter>
        </activity>
        <activity android:name="vn.timtho.app.FacebookLoginActivity" android:exported="true" android:theme="@android:style/Theme.Material.Light.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="timtho" android:host="facebook-login" />
            </intent-filter>
        </activity>
'''
if "vn.timtho.app.FacebookLoginActivity" not in manifest:
    manifest, count = re.subn(r"\s*</application>", "\n" + facebook_components + "    </application>", manifest, count=1)
    if count != 1:
        sys.exit("Could not add Facebook activities to generated AndroidManifest.xml")
    if 'android.permission.INTERNET' not in manifest:
        manifest = manifest.replace("<application", '<uses-permission android:name="android.permission.INTERNET" />\n    <application', 1)
    manifest_path.write_text(manifest, encoding="utf-8")

java_dir.mkdir(parents=True, exist_ok=True)
source = Path(__file__).with_name("FacebookLoginActivity.java").read_text(encoding="utf-8")
(java_dir / "FacebookLoginActivity.java").write_text(source, encoding="utf-8")
location_source = Path(__file__).with_name("LocationSettingsActivity.java").read_text(encoding="utf-8")
(java_dir / "LocationSettingsActivity.java").write_text(location_source, encoding="utf-8")
print("Facebook Login and location settings activities integrated.")
