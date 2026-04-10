/**
 * Expo config plugin: MLKit DEPENDENCIES 메타데이터 충돌 해결
 *
 * @six33/react-native-bg-removal 과 expo-dev-launcher 가
 * 'com.google.mlkit.vision.DEPENDENCIES' 메타데이터를 중복 선언하는 문제를 수정합니다.
 */

const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withMlKitManifestFix(config) {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults;

    // xmlns:tools 네임스페이스 추가
    if (!androidManifest.manifest.$) {
      androidManifest.manifest.$ = {};
    }
    androidManifest.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

    const mainApplication = androidManifest.manifest.application?.[0];
    if (!mainApplication) return config;

    if (!mainApplication['meta-data']) {
      mainApplication['meta-data'] = [];
    }

    const metaDataList = mainApplication['meta-data'];
    const existingIndex = metaDataList.findIndex(
      (m) => m.$?.['android:name'] === 'com.google.mlkit.vision.DEPENDENCIES'
    );

    const newEntry = {
      $: {
        'android:name': 'com.google.mlkit.vision.DEPENDENCIES',
        'android:value': 'subject_segment',
        'tools:replace': 'android:value',
      },
    };

    if (existingIndex >= 0) {
      metaDataList[existingIndex] = newEntry;
    } else {
      metaDataList.push(newEntry);
    }

    return config;
  });
};
