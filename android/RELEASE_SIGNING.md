# Release signing (one-time setup)

Every app on the Play Store must be signed with the same key for the life of
the app. Do this once, then keep the keystore file somewhere safe forever —
if you lose it, you can never update this app again under the same listing.

## 1. Generate a keystore

You need a Java JDK installed to run `keytool` (any JDK 17+ works — you do
**not** need Android Studio, just a JDK). On Windows, macOS, or Linux:

```bash
keytool -genkeypair -v \
  -keystore release.keystore \
  -alias retrospaceattack \
  -keyalg RSA -keysize 2048 -validity 10000
```

It will ask for:
- A keystore password (remember this — `RELEASE_STORE_PASSWORD`)
- Your name/org/city/country (can be anything, it's just metadata)
- A key password (you can press Enter to reuse the keystore password)

This produces a file called `release.keystore`. **Back it up** (e.g. a
password manager or private cloud storage) — do not commit it to git.

## 2. Add it to GitHub Actions as secrets

1. Push this project to a GitHub repository.
2. In the repo: Settings → Secrets and variables → Actions → New repository secret.
3. Add these four secrets:

| Secret name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Output of `base64 -w0 release.keystore` (macOS: `base64 -i release.keystore`) |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password you set above |
| `ANDROID_KEY_ALIAS` | `retrospaceattack` (or whatever alias you used) |
| `ANDROID_KEY_PASSWORD` | The key password you set above |

## 3. Build a signed release

In your GitHub repo, go to the **Actions** tab → **Build Release AAB (Play
Store)** → **Run workflow**. When it finishes, download the
`retro-space-attack-release-aab` artifact — that `.aab` file is what you
upload to the Play Console.

## Local signed builds (optional)

If you ever do install a JDK + Android SDK locally, you can build the same
signed AAB on your machine by setting the same four values as environment
variables before running Gradle:

```bash
export RELEASE_STORE_FILE=/absolute/path/to/release.keystore
export RELEASE_STORE_PASSWORD=your_keystore_password
export RELEASE_KEY_ALIAS=retrospaceattack
export RELEASE_KEY_PASSWORD=your_key_password
cd android
./gradlew bundleRelease
```
