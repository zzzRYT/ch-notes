import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { ExpoConfig } from "expo/config";
import {
  AndroidConfig,
  ConfigPlugin,
  withAndroidManifest,
  withDangerousMod,
} from "expo/config-plugins";

const hotUpdaterChannel = process.env.HOT_UPDATER_CHANNEL ?? "production";
const hotUpdaterBaseUrl = process.env.HOT_UPDATER_BASE_URL ?? null;
// Firebase 설정 파일은 gitignore 대상 — EAS 빌드 서버에서는 file 타입 환경변수로 주입된다.
// eas build를 호출하는 쪽(CI 러너)은 파일도 변수도 없이 config를 읽으므로 없으면 비워 둔다.
const firebaseFile = (envPath: string | undefined, local: string) =>
  envPath ?? (existsSync(local) ? local : undefined);
const googleServicesJson = firebaseFile(
  process.env.GOOGLE_SERVICES_JSON,
  "./google-services.json",
);
const googleServiceInfoPlist = firebaseFile(
  process.env.GOOGLE_SERVICE_INFO_PLIST,
  "./GoogleService-Info.plist",
);
// 빌드 서버에서 빠지면 iOS는 조용히 빌드되고 실행 시 FirebaseApp.configure()에서 죽는다.
if (process.env.EAS_BUILD && !(googleServicesJson && googleServiceInfoPlist)) {
  throw new Error(
    "GOOGLE_SERVICES_JSON / GOOGLE_SERVICE_INFO_PLIST must be set on EAS builds.",
  );
}

if (process.env.EAS_BUILD_PROFILE && !hotUpdaterBaseUrl) {
  throw new Error(
    "HOT_UPDATER_BASE_URL must be set when creating an EAS build.",
  );
}

// 네이티브 자동 screen_view는 단일 Activity/VC라 라우트를 구분 못 한다. 끄고 JS에서 직접 보낸다(#95).
const AUTO_SCREEN_KEY = "google_analytics_automatic_screen_reporting_enabled";
const withoutAutoScreenReporting: ConfigPlugin = (c) =>
  withAndroidManifest(c, (m) => {
    const app = m.modResults.manifest.application?.[0];
    if (!app) throw new Error("AndroidManifest has no <application>.");
    // RNFB analytics 매니페스트가 같은 키를 true로 선언한다 — tools:replace 없이는 병합이 실패한다.
    AndroidConfig.Manifest.ensureToolsAvailable(m.modResults);
    app["meta-data"] = [
      ...(app["meta-data"] ?? []).filter((e) => e.$["android:name"] !== AUTO_SCREEN_KEY),
      {
        $: {
          "android:name": AUTO_SCREEN_KEY,
          "android:value": "false",
          "tools:replace": "android:value",
        } as { "android:name": string; "android:value": string },
      },
    ];
    return m;
  });

// 녹음은 기기에만 둔다 — Android 클라우드 백업에서 뺀다. 넣으면 25MB 한도를 넘겨
// 노트 DB 백업까지 멈춘다. 새 기기로 직접 옮기는 것(device-transfer)에는 남긴다.
const BACKUP_EXCLUDE = '<exclude domain="file" path="recordings/"/>';
const withoutRecordingBackup: ConfigPlugin = (c) =>
  withDangerousMod(
    withAndroidManifest(c, (m) => {
      const app = m.modResults.manifest.application?.[0];
      if (!app) throw new Error("AndroidManifest has no <application>.");
      const attrs = app.$ as Record<string, string>;
      attrs["android:fullBackupContent"] = "@xml/backup_rules";
      attrs["android:dataExtractionRules"] = "@xml/data_extraction_rules";
      return m;
    }),
    [
      "android",
      (m) => {
        const dir = `${m.modRequest.platformProjectRoot}/app/src/main/res/xml`;
        mkdirSync(dir, { recursive: true });
        writeFileSync(
          `${dir}/backup_rules.xml`,
          `<full-backup-content>${BACKUP_EXCLUDE}</full-backup-content>\n`,
        );
        writeFileSync(
          `${dir}/data_extraction_rules.xml`,
          `<data-extraction-rules><cloud-backup>${BACKUP_EXCLUDE}</cloud-backup></data-extraction-rules>\n`,
        );
        return m;
      },
    ],
  );

const config: ExpoConfig = {
  name: "씀씀",
  slug: "ch-note",
  owner: "zzzryt",
  version: "1.1.0",
  orientation: "default",
  icon: "./assets/icon.png",
  scheme: "chlife",
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  splash: {
    image: "./assets/splash-icon.png",
    resizeMode: "contain",
    backgroundColor: "#FDF9F4",
  },
  ios: {
    bundleIdentifier: "com.leejaejin.chlife",
    googleServicesFile: googleServiceInfoPlist,
    supportsTablet: true,
    infoPlist: {
      UIFileSharingEnabled: true,
      LSSupportsOpeningDocumentsInPlace: true,
      // HTTPS 외 자체 암호화 미사용 → 수출규정 면제. 매 빌드 질문 방지.
      ITSAppUsesNonExemptEncryption: false,
      FirebaseAutomaticScreenReportingEnabled: false,
    },
  },
  android: {
    package: "com.leejaejin.chlife",
    googleServicesFile: googleServicesJson,
    // Firebase Analytics가 병합하는 광고 ID 권한 제거 — 광고 ID 미사용(ADR-0029), Play 선언과 일치
    blockedPermissions: [
      "com.google.android.gms.permission.AD_ID",
      // expo-audio가 선언하는 백그라운드 재생 권한 — 쓰지 않는다.
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#FDF9F4",
    },
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-audio",
      {
        microphonePermission:
          "설교를 녹음해 노트와 함께 다시 들을 수 있도록 마이크를 사용합니다. 녹음은 이 기기에만 저장됩니다.",
        // 화면을 꺼도 녹음이 이어진다(iOS audio 백그라운드 모드, Android 마이크 서비스).
        enableBackgroundRecording: true,
      },
    ],
    ["@hot-updater/react-native", { channel: hotUpdaterChannel }],
    // SPM(dynamic frameworks)은 Expo 54 prebuilt core와 충돌 → CocoaPods + static
    ["@react-native-firebase/app", { ios: { disableSPM: true } }],
    // IDFA 미사용 → ATT 프롬프트 불필요
    ["@react-native-firebase/analytics", { ios: { withoutAdIdSupport: true } }],
    [
      "expo-build-properties",
      {
        ios: {
          useFrameworks: "static",
          forceStaticLinking: ["RNFBApp", "RNFBAnalytics"],
        },
        android: {
          // R8 코드 축소·난독화 (Play Console 앱 최적화 권장)
          enableMinifyInReleaseBuilds: true,
          // 미사용 리소스 제거 (minify와 함께 사용)
          enableShrinkResourcesInReleaseBuilds: true,
        },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    hotUpdaterBaseUrl,
    eas: {
      projectId: "813691d9-f5ff-48d6-93c7-47432b44b2ce",
    },
  },
};

export default withoutRecordingBackup(withoutAutoScreenReporting(config));
