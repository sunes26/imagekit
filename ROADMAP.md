# ImageKit App — 개발 로드맵

## 구현 상태 요약

| 기능 | 상태 | 비고 |
|------|------|------|
| 이미지 압축 | ✅ 완료 | expo-image-manipulator |
| 포맷 변환 (JPG/PNG/WEBP) | ✅ 완료 | expo-image-manipulator |
| EXIF 제거 | ✅ 완료 | 재인코딩으로 EXIF 스트립 |
| 이미지 편집 (크롭/회전/뒤집기/필터) | ✅ 완료 | expo-image-manipulator |
| AI 업스케일 (2x/4x) | ✅ 완료 | 리사이징 기반 (진짜 AI 모델 추후 교체 가능) |
| 이미지 → PDF 생성 | ✅ 완료 | expo-print |
| 커스텀 모달 (AppModal) | ✅ 완료 | 5종: success / error / info / warning / confirm |
| SafeArea (상/하단 시스템바) | ✅ 완료 | react-native-safe-area-context |
| 갤러리 저장 | ✅ 완료 | expo-media-library + expo-sharing 폴백 |
| 배경 제거 AI | ✅ 완료 | HF Gradio Space (BRIA-RMBG-1.4) + 온디바이스 폴백 구조 |
| AI 업스케일 고도화 | ✅ 완료 | Real-ESRGAN (HF Space) — 단순 리사이징에서 실제 AI로 교체 |
| GIF ↔ MP4 변환 | ❌ Stub | 파일 복사만 함 → Phase 2 (EAS Build 필요) |
| PDF → 이미지 추출 | ❌ Stub | 1페이지 하드코딩, 파일 복사만 함 → Phase 2 (EAS Build 필요) |

---

## Phase 1 — Expo Go에서 구현 가능 (API 연동)

### 배경 제거 AI (실제 구현)

**선택 방법: Hugging Face Inference API (briaai/RMBG-1.4)**

- 라이선스: Apache 2.0 → 상업용 무료
- 비용: 무료 (Hugging Face 무료 계정 크레딧 한도 내)
- 품질: 최상급 (오픈소스 배경 제거 모델 중 최고 수준)
- API 방식: REST, 이미지 바이너리 전송 → PNG(투명 배경) 반환

**구현 계획:**
1. `src/services/backgroundRemover.ts` 생성
   - Hugging Face API 호출 (RMBG-1.4)
   - Base64 인코딩/디코딩
   - 결과 PNG → 캐시 저장
2. `src/config/apiKeys.ts` (또는 `.env`) — HF_API_TOKEN 환경변수 관리
3. `BackgroundRemoveScreen.tsx` — stub 코드 실제 API 호출로 교체
4. 배경색 적용 (투명 → 흰색/검정): `expo-image-manipulator`로 합성

**API 호출 예시:**
```typescript
const response = await fetch(
  'https://api-inference.huggingface.co/models/briaai/RMBG-1.4',
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${HF_API_TOKEN}`,
      'Content-Type': 'application/octet-stream',
    },
    body: imageBuffer, // expo-file-system으로 읽은 binary
  }
);
// 응답: 투명 배경 PNG binary
```

**대안 (유료 전환 시):**
- Photoroom API ($0.02/장) — 인물/제품 사진 특화 최고 품질
- remove.bg ($9/40크레딧)

---

## Phase 2 — EAS Build (네이티브 빌드) 이후 구현

> Expo Go에서는 네이티브 모듈이 없어 실행 불가. EAS Build로 development client 또는 production 빌드 후 구현.

### GIF ↔ MP4 변환

**필요 라이브러리:** `react-native-ffmpeg` 또는 `ffmpeg-kit-react-native`

**구현 계획:**
1. `ffmpeg-kit-react-native` 설치 (Expo config plugin 존재)
2. `src/services/gifConverter.ts` 생성
   - GIF → MP4: `FFmpegKit.execute('-i input.gif -vf "fps=15" output.mp4')`
   - MP4 → GIF: `FFmpegKit.execute('-i input.mp4 -vf "fps=15,scale=480:-1" output.gif')`
   - FPS, 품질 옵션 파라미터 적용
3. `GifConvertScreen.tsx` — stub `setTimeout + copyAsync` 제거, 실제 변환으로 교체
4. 변환 진행률 콜백 연결 (FFmpegKit Statistics callback)

**예상 결과물:**
- GIF → MP4: 파일 크기 80%+ 감소, 재생 가능한 동영상
- MP4 → GIF: 원하는 FPS/크기로 애니메이션 GIF 생성

---

### PDF → 이미지 추출

**필요 라이브러리:** `react-native-pdf` + `expo-image-manipulator`
또는 서버사이드 처리 (Cloudflare Worker + pdf.js)

**구현 계획 (온디바이스):**
1. `react-native-pdf` 설치 (EAS Build Expo config plugin)
2. `src/services/pdfExtractor.ts` 생성
   - PDF 페이지 수 감지
   - 각 페이지를 지정 DPI(72/150/300)로 렌더링 → PNG/JPG 저장
   - 페이지 범위 선택 (전체 / 특정 범위) 지원
3. `PdfConvertScreen.tsx` — stub 제거, 실제 추출 로직 연결
4. 다중 페이지 결과를 ZIP 또는 갤러리 일괄 저장

**구현 계획 (서버사이드, Expo Go 호환):**
- Cloudflare Worker에 `pdf.js` 배포
- 이미지→PDF는 현재도 동작하므로 역방향(PDF→이미지)만 추가

---

## Phase 3 — 향후 고려사항

| 항목 | 내용 |
|------|------|
| AI 업스케일 고도화 | 단순 리사이징 → Real-ESRGAN 또는 SRCNN 모델 교체 |
| 배경 제거 온디바이스 | `@six33/react-native-bg-removal` (iOS Vision + Android MLKit) — API 비용 0원, EAS Build 필요 |
| 이미지 편집 고도화 | 밝기/대비/채도 슬라이더 (현재는 품질 조정으로 대체) |
| AdMob 실제 광고 연동 | 현재 placeholder, 빌드 후 실제 광고 ID 적용 |
| 프리미엄 구독 결제 | `expo-in-app-purchases` 또는 RevenueCat SDK |

---

## 개발 환경 메모

- **현재 테스트 환경:** Expo Go (Android)
- **isPremium:** `true` 하드코딩 (테스트용) — 릴리즈 전 `false`로 복원 필요
- **EAS Build 전 필수 작업:**
  - `isPremium: false` 복원 (`src/store/useAppStore.ts`)
  - AdMob 실제 광고 단위 ID 입력
  - Hugging Face API 키 환경변수 설정 (`.env`)
  - 앱 서명 키 생성 및 EAS 등록
