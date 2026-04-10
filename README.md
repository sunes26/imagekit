# ImageKit App

React Native (Expo) 기반 이미지 편집 앱.

---

## 기술 스택

- **Framework**: React Native + Expo SDK 52
- **언어**: TypeScript
- **상태관리**: Zustand (`useAppStore`)
- **네비게이션**: React Navigation (Stack + Bottom Tab)
- **스타일**: StyleSheet (테마 토큰 기반 다크/라이트 모드)
- **빌드**: 현재 Expo Go (개발) → 추후 EAS Build (프로덕션)

---

## 프로젝트 구조

```
src/
├── components/
│   ├── tools/         BatchSelector (다중 선택)
│   └── ui/            AppModal, Button, Card, GradientButton, PremiumGateModal
├── hooks/             useTheme, useModal, useImagePicker, useProcessing
├── navigation/        RootNavigator, MainTabNavigator
├── screens/
│   ├── tools/         각 도구별 화면 (아래 기능 목록 참고)
│   ├── results/       ResultScreen
│   ├── HomeScreen, SettingsScreen, PremiumScreen,
│   │   RecentTasksScreen, OnboardingScreen,
│   │   LoadingScreen, ErrorScreen
├── services/          imageProcessor, fileService, aiUpscaler,
│                      backgroundRemover(.ts/.cloud.ts/.device.ts), pdfService
├── store/             useAppStore (Zustand)
└── theme/             spacing, fontSize, fontWeight, borderRadius, colors
```

---

## 구현된 기능

### 1. 이미지 편집 (`ImageEditScreen`)
- **크롭** — 자유 / 1:1 / 4:3 / 16:9 / 3:4 비율, 프리뷰 오버레이
- **회전** — 왼쪽/오른쪽 90° 즉시 적용, 회전 후 픽셀 크기 자동 추적
- **뒤집기** — 수평/수직 즉시 적용
- **필터** — 흑백·세피아·비비드·쿨톤 탭 즉시 적용 (※ 색상 변환 플레이스홀더 — 실제 효과는 EAS Build 후 Skia 구현 필요)
- **밝기/대비** — 드래그 슬라이더(PanResponder `pageX` 델타 방식) + -/+ 버튼 + 프리셋, 400ms 디바운스 적용 (※ 실제 색 보정 효과는 EAS Build 후 Skia 구현 필요)
- 처리 중 로딩 오버레이 (ActivityIndicator)
- 헤더 저장 버튼 → ResultScreen으로 이동

### 2. 이미지 압축 (`ImageCompressScreen`)
- 압축률 슬라이더 조절
- 출력 포맷 선택 (JPG / PNG / WEBP)
- `expo-image-manipulator` 기반 실제 처리 동작

### 3. 포맷 변환 (`FormatConvertScreen`)
- JPG / PNG / WEBP / HEIC 간 변환
- 메타데이터 제거 옵션
- `expo-image-manipulator` 기반 실제 처리 동작

### 4. EXIF 데이터 제거 (`ExifRemoveScreen`)
- GPS / 카메라 정보 / 날짜 등 메타데이터 제거
- `expo-image-manipulator` 기반 실제 처리 동작

### 5. AI 업스케일 (`AiUpscaleScreen`)
- Real-ESRGAN (Hugging Face ZeroGPU Space 활용)
- 2× / 4× 스케일 선택
- 무료 일일 3회 제한 (Zustand 영속화)
- 프리미엄 게이트

### 6. 배경 제거 (`BackgroundRemoveScreen`)
- 클라우드 API (`backgroundRemover.cloud.ts`) 방식으로 동작
- 출력 포맷 (PNG / JPG), 배경 색상 (투명 / 흰색 / 검정), 엣지 정밀 처리 옵션
- 온디바이스 모드는 EAS Build 후 구현 예정

### 7. GIF ↔ MP4 변환 (`GifConvertScreen`)
- UI/UX 완성 (방향 선택, 품질, FPS, 해상도 제한)
- **핵심 변환 로직은 스텁 상태** — EAS Build 후 구현 필요

### 8. PDF 변환 (`PdfConvertScreen`)
- 이미지 → PDF 생성: `expo-print` 기반 실제 동작
- **PDF → 이미지 추출은 스텁 상태** — EAS Build 후 구현 필요

---

## EAS Build 후 구현 목록

> Expo Go에서는 네이티브 모듈이 없어 동작하지 않는 기능들.
> `eas build --platform android --profile development` 실행 후 아래 순서대로 구현.

### 1. 밝기 / 대비 / 흑백 / 세피아 실제 필터

**패키지**: `@shopify/react-native-skia`

현재 `imageProcessor.ts`의 brightness/contrast는 JPEG 압축률(`compress`)을 미세하게 바꾸는 플레이스홀더로 시각적 효과가 거의 없음. 흑백·세피아·비비드·쿨톤도 PNG 재인코딩만 하여 색상 변환 없음.

**구현 방향**:
- `ColorMatrix` 필터를 사용해 이미지에 색 보정 적용
- `Surface.makeImageSnapshot()` → base64 → 파일 저장 흐름
- 대상: `src/services/imageProcessor.ts` → `applyFilter()` 함수 교체

**필터별 ColorMatrix 값**:

| 필터 | ColorMatrix |
|------|-------------|
| brightness | `[1,0,0,0,v, 0,1,0,0,v, 0,0,1,0,v, 0,0,0,1,0]` (v = value/255) |
| contrast | 중간값 기준 선형 스케일 매트릭스 |
| grayscale | `[0.21,0.72,0.07,0,0, ...]` |
| sepia | 표준 세피아 매트릭스 |
| vivid | 채도(saturation) 부스트 매트릭스 |
| cool | 청색 채널 boost + 적색 채널 감소 |

```bash
npx expo install @shopify/react-native-skia
```

---

### 2. GIF ↔ MP4 변환

**패키지**: `ffmpeg-kit-react-native`

현재 `GifConvertScreen.tsx`에 UI만 있고 변환 로직은 스텁.

```bash
npx expo install ffmpeg-kit-react-native
```

---

### 3. PDF → 이미지 추출

**패키지**: `expo-print` + 네이티브 PDF 렌더러

현재 `PdfConvertScreen.tsx`에 이미지→PDF는 동작하나 PDF→이미지 방향은 스텁.

---

### 4. 온디바이스 배경 제거 (AI)

**패키지**: `@six33/react-native-bg-removal`

- Android: Google MLKit Subject Segmentation (Android 9+)
- iOS: Apple Vision Framework (iOS 17+)
- 구현 코드는 `src/services/backgroundRemover.device.ts`에 주석으로 준비되어 있음

```bash
npx expo install @six33/react-native-bg-removal
```

---

## EAS Build 실행 방법

```bash
# EAS CLI 설치
npm install -g eas-cli

# 로그인
eas login

# 빌드 설정 초기화 (최초 1회)
eas build:configure

# Android 개발 빌드
eas build --platform android --profile development
```

---

## 로컬 개발 (Expo Go)

```bash
cd ImageKitApp
npm install
npx expo start
```

Expo Go 앱에서 QR 코드 스캔하거나 Android 에뮬레이터에서 실행.

---

## 미구현 / 추후 작업

### EAS Build 필요 항목

| 항목 | 상태 | 필요 패키지 |
|------|------|------------|
| 밝기/대비 실제 색 보정 | 플레이스홀더 | `@shopify/react-native-skia` |
| 흑백/세피아/비비드/쿨톤 실제 색 변환 | 플레이스홀더 | `@shopify/react-native-skia` |
| GIF ↔ MP4 변환 로직 | 스텁 | `ffmpeg-kit-react-native` |
| PDF → 이미지 추출 | 스텁 | 네이티브 PDF 렌더러 |
| 온디바이스 배경 제거 | 스텁 | `@six33/react-native-bg-removal` |
| AdMob 실제 광고 표시 | Mock (플레이스홀더) | `react-native-google-mobile-ads` |
| RevenueCat 실제 결제 | Mock (시뮬레이션) | `react-native-purchases` |

### 추가 작업 항목

| 항목 | 상태 | 비고 |
|------|------|------|
| iOS 지원 | 미확인 | Android 위주 개발됨 |
| ExifRemoveScreen 광고 교체 | 완료 대기 | AdBanner 연동 필요 |
