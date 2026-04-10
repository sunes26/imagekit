# EAS Build 후 구현 목록

EAS Build (커스텀 네이티브 빌드) 없이는 동작하지 않는 기능 목록.
Expo Go 개발 단계가 끝나고 `eas build` 실행 후 아래 항목을 순서대로 구현할 것.

---

## 1. 밝기 / 대비 / 흑백 / 세피아 실제 필터 구현

**패키지:** `@shopify/react-native-skia`

**배경:**
`expo-image-manipulator`는 크롭·회전·뒤집기·리사이즈만 지원하며 컬러 매트릭스 연산이 없다.
현재 `imageProcessor.ts`의 brightness/contrast는 JPEG 압축률(`compress`)을 살짝 바꾸는 플레이스홀더로,
시각적 효과가 거의 없다. 흑백·세피아·비비드·쿨톤도 마찬가지로 실제 컬러 변환이 없다.

**구현 방향:**
- `@shopify/react-native-skia`의 `ColorMatrix` 필터를 사용해 이미지 위에 색 보정 적용
- 처리 결과를 파일로 저장하려면 Skia `Surface` → `makeImageSnapshot()` → base64 → 파일 저장 흐름 사용
- 대상 파일: `src/services/imageProcessor.ts` → `applyFilter()` 함수 교체

**필터별 ColorMatrix 값 (참고):**

| 필터 | 설명 |
|------|------|
| brightness | `[1,0,0,0,v, 0,1,0,0,v, 0,0,1,0,v, 0,0,0,1,0]` (v = value/255) |
| contrast | 중간값 기준 선형 스케일 매트릭스 |
| grayscale | `[0.21,0.72,0.07,0,0, ...]` |
| sepia | 표준 세피아 매트릭스 |
| vivid | 채도(saturation) 부스트 매트릭스 |
| cool | 청색 채널 boost + 적색 채널 감소 |

**설치 명령어:**
```bash
npx expo install @shopify/react-native-skia
```

---

## 2. GIF ↔ MP4 변환

**패키지:** `ffmpeg-kit-react-native`

**배경:** 현재 `src/screens/tools/GifConvertScreen.tsx`에 스텁(stub)만 있음.

**설치 명령어:**
```bash
npx expo install ffmpeg-kit-react-native
```

---

## 3. PDF → 이미지 추출

**패키지:** `expo-print` + 서버사이드 처리 또는 네이티브 PDF 렌더러

**배경:** 현재 `src/screens/tools/PdfConvertScreen.tsx`에 스텁만 있음.

---

## 4. 온디바이스 배경 제거 (AI)

**패키지:** `@six33/react-native-bg-removal`

**배경:** `src/services/backgroundRemover.device.ts`에 스텁만 있음.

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

# 빌드 완료 후 디바이스에 설치하면 Expo Go 대신 커스텀 클라이언트 사용
```
