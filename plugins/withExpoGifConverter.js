/**
 * Expo config plugin: expo-gif-converter 로컬 네이티브 모듈 Android 등록
 *
 * Expo autolinking이 로컬 모듈을 EAS 빌드 서버에서 등록하지 못하는 문제를 해결합니다.
 * settings.gradle에 직접 include하고 app/build.gradle에 dependency를 추가합니다.
 * 로컬 모듈의 build.gradle에 적용된 'expo-module' Gradle 플러그인이 나머지 등록을 처리합니다.
 */

const { withSettingsGradle, withAppBuildGradle } = require('@expo/config-plugins');

const withExpoGifConverter = (config) => {
  // 1. settings.gradle에 로컬 모듈 프로젝트 추가
  config = withSettingsGradle(config, (config) => {
    if (!config.modResults.contents.includes(':expo-gif-converter')) {
      config.modResults.contents += `
// expo-gif-converter 로컬 네이티브 모듈
include ':expo-gif-converter'
project(':expo-gif-converter').projectDir = new File(rootProject.projectDir, '../modules/expo-gif-converter/android')
`;
    }
    return config;
  });

  // 2. app/build.gradle dependencies에 추가
  config = withAppBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes("project(':expo-gif-converter')")) {
      config.modResults.contents = config.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    implementation project(':expo-gif-converter')`
      );
    }
    return config;
  });

  return config;
};

module.exports = withExpoGifConverter;
