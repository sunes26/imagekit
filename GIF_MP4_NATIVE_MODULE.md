# GIF ↔ MP4 네이티브 모듈 개발 계획

## 개요

FFmpeg 없이 Android/iOS 네이티브 API + 검증된 라이브러리 조합으로
GIF↔MP4 변환 기능을 Expo 네이티브 모듈로 구현한다.

**목표:**
- 오프라인 동작 (서버 불필요)
- EAS Build 안정성 (Maven 배포 라이브러리만 사용)
- 기존 `gifConvertService` 인터페이스 유지

---

## 기술 스택

### Android

| 역할 | 라이브러리 | 이유 |
|------|-----------|------|
| GIF 디코딩 (프레임별) | `pl.droidsonroids.gif:android-gif-drawable:1.2.31` | `seekToFrameAndGet(i)`로 합성된 Bitmap 동기 반환. 델타 프레임·팔레트·투명도를 라이브러리가 처리. AAR에 `.so` 포함 → NDK 빌드 불필요. Maven Central 정상 배포 |
| MP4 인코딩 | `MediaCodec` + `MediaMuxer` | Android OS 기본 API. H.264/AVC. ByteBuffer 모드 사용 |
| MP4 디코딩 (프레임 추출) | `MediaMetadataRetriever` | Android OS 기본 API |
| GIF 인코딩 | `com.squareup:gifencoder:0.10.1` | Pure Java, 의존성 없음, Maven Central 정상 배포, 2026년 현재 active |

### iOS

| 역할 | 프레임워크 | 이유 |
|------|-----------|------|
| GIF 디코딩 (프레임별) | `ImageIO` (`CGImageSourceCreateImageAtIndex`) | OS 기본 API. 합성된 CGImage 직접 반환. 델타 프레임 처리 내장 |
| MP4 인코딩 | `AVFoundation` (`AVAssetWriter` + `AVAssetWriterInputPixelBufferAdaptor`) | OS 기본 API |
| MP4 디코딩 (프레임 추출) | `AVFoundation` (`copyCGImage(at:actualTime:)` 루프) | 순서 보장. `generateCGImagesAsynchronously` 대신 사용 |
| GIF 인코딩 | `ImageIO` (`CGImageDestinationCreateWithURL`) | OS 기본 API. GIF 쓰기 지원 |

### JavaScript / TypeScript

| 역할 | 도구 |
|------|------|
| 네이티브 모듈 바인딩 | `expo-modules-core` |
| 진행률 이벤트 | `EventEmitter` (`sendEvent`) |
| 기존 서비스 연동 | `gifConvertService.ts` 교체 |

---

## 모듈 구조

```
ImageKitApp/
└── modules/
    └── expo-gif-converter/
        ├── package.json
        ├── expo-module.config.json
        ├── src/
        │   ├── index.ts                     # public export
        │   └── ExpoGifConverterModule.ts    # NativeModule 타입 정의
        ├── android/
        │   └── src/main/java/expo/modules/gifconverter/
        │       ├── ExpoGifConverterModule.kt    # Expo module 진입점 + EventEmitter
        │       ├── GifToMp4Converter.kt         # GIF→MP4 로직
        │       └── Mp4ToGifConverter.kt         # MP4→GIF 로직
        └── ios/
            ├── ExpoGifConverterModule.swift     # Expo module 진입점 + EventEmitter
            ├── GifToMp4Converter.swift          # GIF→MP4 로직
            └── Mp4ToGifConverter.swift          # MP4→GIF 로직
```

---

## TypeScript 인터페이스

진행률은 Promise 파라미터가 아닌 **EventEmitter** 방식으로 수신한다.
네이티브 모듈에서 JS 함수를 콜백으로 받는 패턴은 장시간 작업에서 지원되지 않는다.

```typescript
// modules/expo-gif-converter/src/ExpoGifConverterModule.ts

export interface GifToMp4Options {
  quality?: 'low' | 'medium' | 'high'; // default: 'medium'
}

export interface Mp4ToGifOptions {
  fps?: number;    // default: 10
  width?: number;  // default: 원본 너비 (비율 유지)
  quality?: 'low' | 'medium' | 'high'; // default: 'medium'
}

// 진행률 이벤트 페이로드
export interface GifConvertProgressEvent {
  current: number;
  total: number;
}

export interface ExpoGifConverterModule {
  gifToMp4(inputPath: string, outputPath: string, options?: GifToMp4Options): Promise<string>;
  mp4ToGif(inputPath: string, outputPath: string, options?: Mp4ToGifOptions): Promise<string>;
  addListener(eventName: 'onProgress', listener: (event: GifConvertProgressEvent) => void): void;
  removeListeners(count: number): void;
}
```

**사용 예:**
```typescript
import ExpoGifConverter from 'expo-gif-converter';

// 진행률 구독
const sub = ExpoGifConverter.addListener('onProgress', ({ current, total }) => {
  setProgress(`${current}/${total} 프레임`);
});

const result = await ExpoGifConverter.gifToMp4(inputPath, outputPath, { quality: 'medium' });
sub.remove();
```

---

## Android 구현 상세

### GIF → MP4 (`GifToMp4Converter.kt`)

**핵심 API:** `seekToFrameAndGet(i)` — synchronized 블록 내에서 seek + Bitmap 복사를 원자적으로 처리. `seekToFrame()` (비동기) + `currentFrame` (존재하지 않음) 조합은 사용 불가.

```
[입력] GIF 파일 경로
  │
  ├─ GifDrawable 로드
  │    - numberOfFrames: 프레임 수
  │    - seekToFrameAndGet(i): 동기, 합성된 Bitmap 반환 (델타 처리 완료)
  │    - getFrameDuration(i): 프레임 지연시간 (ms)
  │
  ├─ MediaCodec 설정 (H.264, ByteBuffer 모드)
  │    - width, height: GIF 크기 (16의 배수로 올림)
  │    - bitrate: quality에 따라 결정
  │      - low:    width * height * fps * 0.07
  │      - medium: width * height * fps * 0.15
  │      - high:   width * height * fps * 0.25
  │    - framerate: GIF 평균 FPS로 설정
  │    - color format: COLOR_FormatYUV420Flexible (ByteBuffer 모드)
  │
  ├─ MediaMuxer 설정
  │    - OutputFormat.MUXER_OUTPUT_MPEG_4
  │
  ├─ 프레임 루프
  │    for i in 0 until frameCount:
  │      1. bitmap = gifDrawable.seekToFrameAndGet(i)  // 동기 Bitmap 획득
  │      2. bitmap → YUV ByteBuffer 변환 (ARGB_8888 → YUV420)
  │      3. MediaCodec.queueInputBuffer(yuvBuffer, pts)
  │      4. MediaCodec 출력 버퍼 drain → MediaMuxer.writeSampleData
  │      5. pts += getFrameDuration(i) * 1000L  // ms → μs
  │      6. sendEvent("onProgress", {current: i+1, total: frameCount})
  │
  └─ MediaCodec EOS signal → drain → MediaMuxer stop/release
[출력] MP4 파일 경로
```

**GIF 크기 16의 배수 처리 (MediaCodec H.264 요구사항):**
```kotlin
val alignedWidth  = (gifWidth  + 15) / 16 * 16
val alignedHeight = (gifHeight + 15) / 16 * 16
```

**ByteBuffer 모드 선택 이유:**
`seekToFrameAndGet(i)`로 Bitmap을 직접 받는 구조이므로, Surface 모드(InputSurface 별도 생성, Canvas 드로우, signalEndOfInputStream 관리)보다 ByteBuffer 모드 + YUV 변환이 더 직관적이고 구현이 단순하다.

---

### MP4 → GIF (`Mp4ToGifConverter.kt`)

```
[입력] MP4 파일 경로, fps, width
  │
  ├─ MediaMetadataRetriever로 메타데이터 추출
  │    - METADATA_KEY_DURATION: 영상 길이 (ms)
  │    - METADATA_KEY_VIDEO_WIDTH, HEIGHT: 원본 크기
  │
  ├─ 출력 크기 계산
  │    - targetWidth  = options.width ?: originalWidth
  │    - targetHeight = (originalHeight * targetWidth / originalWidth)
  │
  ├─ 타임스탬프 생성
  │    - interval = 1000 / fps (ms)
  │    - timestamps = [0, interval, interval*2, ..., duration]
  │
  ├─ 프레임 추출 루프
  │    for (idx, ts) in timestamps:
  │      getFrameAtTime(ts * 1000L, OPTION_CLOSEST_SYNC) → Bitmap
  │      Bitmap.createScaledBitmap(targetWidth, targetHeight, true)
  │      gifEncoder.addImage(bitmap)
  │      sendEvent("onProgress", {current: idx+1, total: timestamps.size})
  │
  └─ gifEncoder.finish() → GIF 파일 저장
[출력] GIF 파일 경로
```

**GIF 인코더:**
```gradle
implementation 'com.squareup:gifencoder:0.10.1'
```
Pure Java, 의존성 없음, Maven Central 정상 등록 확인.

---

## iOS 구현 상세

### GIF → MP4 (`GifToMp4Converter.swift`)

**핵심: delay time 읽기**
GIF 스펙상 delay=0 프레임이 존재할 수 있다. 브라우저 관례에 따라 0ms → 100ms로 처리.

```swift
// ✅ 올바른 delay time 읽기
let gifProps = props[kCGImagePropertyGIFDictionary as String] as? [String: Any]
let unclampedDelay = gifProps?[kCGImagePropertyGIFUnclampedDelayTime as String] as? Double
let clampedDelay   = gifProps?[kCGImagePropertyGIFDelayTime as String] as? Double
let rawDelay = unclampedDelay ?? clampedDelay ?? 0.1
let frameDelay = rawDelay < 0.011 ? 0.1 : rawDelay  // 0에 가까운 값은 100ms로
```

```
[입력] GIF 파일 경로
  │
  ├─ CGImageSource 생성
  │    - CGImageSourceCreateWithURL
  │    - CGImageSourceGetCount → frameCount
  │
  ├─ 각 프레임 정보 추출
  │    for i in 0..<frameCount:
  │      - CGImageSourceCreateImageAtIndex(source, i, nil) → CGImage
  │        (ImageIO가 델타 프레임 합성 처리)
  │      - CGImageSourceCopyPropertiesAtIndex → delay time 추출
  │        UnclampedDelayTime 우선, 없으면 DelayTime, 0ms면 100ms fallback
  │
  ├─ AVAssetWriter 설정
  │    - fileType: .mp4
  │    - videoSettings: H.264, width, height, bitrate
  │
  ├─ AVAssetWriterInputPixelBufferAdaptor 설정
  │    - pixelFormatType: kCVPixelFormatType_32ARGB
  │
  ├─ 프레임 루프
  │    for i in 0..<frameCount:
  │      1. CGImage → CVPixelBuffer (CGContext 드로우)
  │      2. adaptor.append(pixelBuffer, withPresentationTime: pts)
  │      3. pts += CMTimeMakeWithSeconds(frameDelay, 600)
  │      4. sendEvent("onProgress", ["current": i+1, "total": frameCount])
  │
  └─ assetWriter.finishWriting(completionHandler:)
[출력] MP4 파일 경로
```

---

### MP4 → GIF (`Mp4ToGifConverter.swift`)

**핵심: 프레임 순서 보장**
`generateCGImagesAsynchronously`는 콜백 순서를 보장하지 않는다.
대신 `copyCGImage(at:actualTime:)` 동기 루프를 사용해 순서를 보장한다.

```
[입력] MP4 파일 경로, fps, width
  │
  ├─ AVAsset + AVAssetImageGenerator 설정
  │    - maximumSize: CGSize(targetWidth, 0)  // 비율 유지
  │    - appliesPreferredTrackTransform: true
  │    - requestedTimeToleranceBefore/After: .zero  // 정확한 프레임
  │
  ├─ 타임스탬프 배열 생성
  │    - interval = 1.0 / fps
  │    - times: [CMTime] = stride(from: 0, to: duration, by: interval)
  │
  ├─ 프레임 추출 루프 (동기, 순서 보장)
  │    for (idx, time) in times.enumerated():
  │      var actualTime = CMTime.zero
  │      let cgImage = try generator.copyCGImage(at: time, actualTime: &actualTime)
  │      frames.append(cgImage)
  │      sendEvent("onProgress", ["current": idx+1, "total": times.count])
  │
  ├─ CGImageDestination 생성 (GIF)
  │    - CGImageDestinationCreateWithURL(url, kUTTypeGIF, frames.count, nil)
  │    - 루프 횟수: kCGImagePropertyGIFLoopCount = 0 (무한)
  │
  ├─ 프레임 추가
  │    for frame in frames:
  │      properties = [kCGImagePropertyGIFDictionary:
  │                    [kCGImagePropertyGIFDelayTime: 1.0 / fps]]
  │      CGImageDestinationAddImage(dest, frame, properties as CFDictionary)
  │
  └─ CGImageDestinationFinalize(dest)
[출력] GIF 파일 경로
```

---

## Expo 모듈 설정 파일

### `expo-module.config.json`

```json
{
  "platforms": ["android", "ios"],
  "android": {
    "modules": ["expo.modules.gifconverter.ExpoGifConverterModule"]
  },
  "ios": {
    "modules": ["ExpoGifConverterModule"]
  }
}
```

### `android/build.gradle` (모듈 내)

```gradle
dependencies {
  implementation 'pl.droidsonroids.gif:android-gif-drawable:1.2.31'
  implementation 'com.squareup:gifencoder:0.10.1'
}
```

### `app.json` 플러그인 추가 불필요

`expo-modules-core` 기반 로컬 모듈은 `package.json`에 경로로 추가하면 자동 연결됨:
```json
{
  "dependencies": {
    "expo-gif-converter": "./modules/expo-gif-converter"
  }
}
```

---

## gifConvertService.ts 연동

기존 `gifConvertService` 인터페이스를 그대로 유지하고, 내부 구현만 교체.
진행률은 EventEmitter로 수신하여 기존 `onProgress?: (step: string) => void` 시그니처에 매핑한다.

```typescript
// src/services/gifConvertService.ts (수정 후)

import * as FileSystem from 'expo-file-system';
import ExpoGifConverter from 'expo-gif-converter';
import Constants from 'expo-constants';

export type GifConvertDirection = 'gif-to-mp4' | 'mp4-to-gif';
export type GifConvertQuality = 'low' | 'medium' | 'high';

export interface GifConvertOptions {
  direction: GifConvertDirection;
  fps: number;
  quality: GifConvertQuality;
  onProgress?: (step: string) => void;
}

export interface GifConvertResult {
  uri: string;
  size: number;
}

const nativeGifService: GifConvertService = {
  isSupported: () => true,

  async convert(inputUri, options) {
    const { direction, fps, quality, onProgress } = options;
    const ext = direction === 'gif-to-mp4' ? 'mp4' : 'gif';
    const outputUri = `${FileSystem.cacheDirectory}convert_${Date.now()}.${ext}`;

    // EventEmitter로 진행률 수신 → 기존 onProgress 콜백으로 변환
    const sub = onProgress
      ? ExpoGifConverter.addListener('onProgress', ({ current, total }) => {
          onProgress(`변환 중... ${current}/${total} 프레임`);
        })
      : null;

    try {
      if (direction === 'gif-to-mp4') {
        await ExpoGifConverter.gifToMp4(inputUri, outputUri, { quality });
      } else {
        await ExpoGifConverter.mp4ToGif(inputUri, outputUri, { fps, quality });
      }
    } finally {
      sub?.remove();
    }

    const info = await FileSystem.getInfoAsync(outputUri);
    return { uri: outputUri, size: (info as any).size ?? 0 };
  },
};

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const gifConvertService: GifConvertService = isExpoGo
  ? unsupportedService
  : nativeGifService;
```

---

## 개발 단계 (Phases)

### Phase 0 — 환경 준비 (0.5일)

- [ ] `modules/expo-gif-converter/` 디렉토리 생성
- [ ] `package.json`, `expo-module.config.json` 작성
- [ ] `expo-modules-core` 의존성 확인
- [ ] `com.squareup:gifencoder:0.10.1` Gradle sync 검증
- [ ] `android-gif-drawable:1.2.31` Gradle sync 검증
- [ ] Android 로컬 빌드 환경 확인

### Phase 1 — Android GIF→MP4 (1일)

- [ ] `ExpoGifConverterModule.kt` 기본 구조 + EventEmitter 설정
- [ ] `GifToMp4Converter.kt` 구현
  - [ ] `seekToFrameAndGet(i)` 프레임 추출
  - [ ] MediaCodec ByteBuffer 모드 설정
  - [ ] Bitmap → YUV420 변환
  - [ ] 프레임 루프 + PTS 계산 (ms → μs)
  - [ ] MediaMuxer 출력
- [ ] `sendEvent("onProgress")` 연동
- [ ] 로컬 빌드 테스트 (샘플 GIF로 MP4 생성 확인)

### Phase 2 — Android MP4→GIF (1일)

- [ ] `Mp4ToGifConverter.kt` 구현
  - [ ] MediaMetadataRetriever 메타데이터 추출
  - [ ] 타임스탬프 계산 및 프레임 추출
  - [ ] `gifencoder` 연동 (`addImage` 루프)
- [ ] 로컬 빌드 테스트 (샘플 MP4로 GIF 생성 확인)

### Phase 3 — iOS GIF→MP4 (0.5일)

- [ ] `ExpoGifConverterModule.swift` 기본 구조 + EventEmitter 설정
- [ ] `GifToMp4Converter.swift` 구현
  - [ ] CGImageSource 프레임 추출 + UnclampedDelayTime 처리
  - [ ] AVAssetWriter + PixelBufferAdaptor 설정
  - [ ] CGImage → CVPixelBuffer 변환
- [ ] iOS 시뮬레이터 테스트

### Phase 4 — iOS MP4→GIF (0.5일)

- [ ] `Mp4ToGifConverter.swift` 구현
  - [ ] `copyCGImage(at:actualTime:)` 동기 루프 (순서 보장)
  - [ ] CGImageDestination GIF 인코딩
- [ ] iOS 시뮬레이터 테스트

### Phase 5 — TypeScript 연동 및 서비스 교체 (0.5일)

- [ ] `modules/expo-gif-converter/src/index.ts` 작성
- [ ] `gifConvertService.ts` 네이티브 구현으로 교체
- [ ] EventEmitter → `onProgress` 콜백 브릿지 검증
- [ ] `GifConvertScreen.tsx` 안내 메시지 원복
- [ ] TypeScript 타입 검증

### Phase 6 — EAS Build 검증 (0.5일)

- [ ] EAS preview 빌드
- [ ] 실제 디바이스에서 GIF→MP4, MP4→GIF 모두 테스트
- [ ] 대용량 GIF (5MB+), 많은 프레임 GIF (100프레임+) 엣지케이스 테스트
- [ ] 메모리 사용량 확인 (OutOfMemoryError 여부)

---

## 예상 일정

| 단계 | 예상 시간 |
|------|---------|
| Phase 0: 환경 준비 | 0.5일 |
| Phase 1: Android GIF→MP4 | 1일 |
| Phase 2: Android MP4→GIF | 1일 |
| Phase 3: iOS GIF→MP4 | 0.5일 |
| Phase 4: iOS MP4→GIF | 0.5일 |
| Phase 5: TS 연동 | 0.5일 |
| Phase 6: EAS 검증 | 0.5일 |
| **합계** | **~4.5일** |

---

## 위험 요소 및 대응

| 위험 | 가능성 | 대응 |
|------|-------|------|
| MediaCodec YUV 변환 색상 오류 | 중간 | libyuv 래핑 or 수동 ARGB→YUV 변환 함수 검증 |
| 대용량 GIF OutOfMemoryError | 중간 | `seekToFrameAndGet` 후 bitmap.recycle() 명시적 호출, 청크 단위 처리 |
| GIF 프레임 수 너무 많음 (1000+) | 낮음 | maxFrames 옵션 추가, 초과 시 균등 간격 샘플링 |
| iOS `copyCGImage` 느린 처리 | 낮음 | `requestedTimeToleranceBefore/After = .zero` 완화 → `.positiveInfinity`로 속도 조절 |
| EAS Build에서 android-gif-drawable .so 충돌 | 매우 낮음 | AAR 내 prebuilt .so이므로 Retrofit 수준의 안정성. Maven Central 정상 배포 확인됨 |

---

## 수정 이력

| 항목 | 수정 내용 |
|------|---------|
| Android 프레임 추출 API | `seekToFrame(i)` (비동기, currentFrame 없음) → `seekToFrameAndGet(i)` (동기, Bitmap 반환) |
| iOS GIF delay time | `kCGImagePropertyGIFDelayTime` 단독 → `UnclampedDelayTime` 우선 + 0ms fallback (100ms) |
| GIF 인코더 버전 | `0.9.0` (없음) → `0.10.1` (Maven Central 확인) |
| android-gif-drawable 버전 | `1.2.29` → `1.2.31` (Maven Central 최신) |
| iOS MP4→GIF 프레임 추출 | `generateCGImagesAsynchronously` (순서 미보장) → `copyCGImage(at:actualTime:)` 동기 루프 |
| onProgress 설계 | Promise 파라미터 콜백 → EventEmitter `sendEvent` 방식 |
| MediaCodec 모드 | Surface 모드 → ByteBuffer 모드 (Bitmap 직접 수신 구조에 더 적합) |

---

## 참고 자료

- [android-gif-drawable GitHub](https://github.com/koral--/android-gif-drawable) — `seekToFrameAndGet` API 문서
- [MediaCodec Android Docs](https://developer.android.com/reference/android/media/MediaCodec) — ByteBuffer 모드 인코딩
- [square/gifencoder](https://github.com/square/gifencoder) — Pure Java GIF 인코더
- [expo-modules-core 로컬 모듈 가이드](https://docs.expo.dev/modules/get-started/) — 모듈 구조
- [CGImageDestination Apple Docs](https://developer.apple.com/documentation/imageio/cgimagedestinaion) — iOS GIF 인코딩
- [AVAssetWriter Apple Docs](https://developer.apple.com/documentation/avfoundation/avassetwriter) — iOS MP4 인코딩
