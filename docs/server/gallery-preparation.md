# 갤러리 웹용 사진 준비

상태: 6-2단계 로컬 변환·파일 검사 완료(2026-12-03). 서버 등록·공개·배포는 하지 않았습니다.

## 입력과 결과

사용자가 지정한 수정본 폴더에서 `#DSC01104_체리골드-` 접두사 사진 1개를 제외했습니다. 파일명 순서대로 26장을 선택했습니다. 기존 약 20장 예상보다 많지만 API 상한 30장 이내입니다. 원본 파일명·경로와 실제 파일 대응표는 이 문서나 Git에 넣지 않습니다.

결과물은 저장소 밖 결혼준비/wedding-gallery-web 폴더에 있습니다.

```text
wedding-gallery-web/
  gallery-01/v1/thumbnail.jpg
  gallery-01/v1/full.jpg
  ...
  gallery-26/v1/thumbnail.jpg
  gallery-26/v1/full.jpg
  manifest.json
  contact-sheet.jpg
```

manifest에는 photoId, variant, objectKey, 크기·해상도·SHA-256·품질과 원본 파일명/해시·순서 대응표가 있습니다. 대응표는 로컬 전용이며 서버의 공개 응답/소스에 복사하지 않습니다. isPublic=false, status=local-review-only입니다. 아직 서버 입력 SQL이나 업로드 명령을 생성하지 않았습니다. 실제 D1 등록 전 별도 형식 변환·검증이 필요합니다.

## 도구와 처리 방식

server/scripts/prepare-gallery.swift는 macOS의 기본 ImageIO·CoreGraphics·CryptoKit·AppKit을 사용합니다. 패키지를 추가하지 않았고 이미지를 외부 서비스에 보내지 않습니다. 원본을 읽고 픽셀을 재인코딩해 사본만 만듭니다.

- 썸네일: 긴 변 최대 800px, JPEG 품질 0.72부터 크기에 따라 0.50까지 조정. 50KB는 목표이며 품질 하한 아래로 더 낮추지 않음.
- 확대본: 긴 변 최대 1800px, JPEG 품질 0.86부터 0.68까지 조정, 목표 최대 1MB.
- 원본 비율 유지·EXIF 방향 보정·sRGB 변환. 임의 크롭이나 인물 보정 없음.
- ImageIO 인코더가 새 EXIF 블록을 자동 생성해 첫 검사가 중단됐습니다. APP1(EXIF/XMP)·APP13(IPTC/Photoshop)·COM을 JPEG 스트림에서 제거하도록 보완한 뒤 전체 재실행했습니다. JPEG 테이블·sRGB 프로필은 유지합니다.
- 원본별 변환 전후 SHA-256을 대조합니다. 출력 재열기/디코딩·metadata 검사 후 기록합니다.

기존 출력 폴더가 있으면 덮어쓰지 않고 중단합니다. 실패한 생성 폴더는 부분 결과일 수 있으므로 완성 manifest·검증 결과가 있는지 확인합니다. 실제 처리 중단 때 생성된 사본 1개는 임시 폴더로 이동하고 새 결과를 만들었습니다. 원본은 수정하지 않았습니다.

실행에는 Git 밖에 둔 selection JSON 경로를 인수로 줍니다. JSON에는 source(원본 폴더 절대 경로), files(순서대로 선택한 원본 절대 경로 배열), output(저장소 밖 새 출력 폴더 절대 경로)이 필요합니다. 실제 selection JSON을 Git에 추가하지 않습니다.

```sh
swift -module-cache-path /tmp/wedding-swift-cache server/scripts/prepare-gallery.swift /absolute/private/selection.json
```

[Apple ImageIO 썸네일 생성](https://developer.apple.com/documentation/imageio/cgimagesourcecreatethumbnailatindex(_:_:_:))과 [방향 보정 옵션](https://developer.apple.com/documentation/imageio/kcgimagesourcecreatethumbnailwithtransform)을 참고했습니다.

## 검증 결과

| 항목 | 결과 |
| --- | --- |
| 원본 선택 | 26장, 총 566,042,624바이트 |
| 썸네일 26개 | 총 1,362,906바이트, 개별 41,978~109,110바이트 |
| 확대본 26개 | 총 13,903,264바이트, 개별 350,149~976,781바이트 |
| 웹용 52개 합계 | 15,266,170바이트, 원본 대비 약 97.3% 감소 |
| 썸네일 목표 50KB 초과 | 11개. 원본 디테일·품질 하한 유지 결과이며 고지함 |
| 확대본 1MB 초과 | 없음 |
| 원본 SHA-256 | 26개 모두 동일 |
| 출력 해시·바이트·해상도·제외 파일 | 52개 검사 통과 |
| EXIF/GPS·XMP·IPTC·댓글 | JPEG marker와 ImageIO 속성 검사로 미포함 확인 |
| 이미지 디코딩 | 52개 통과 |
| 시각 검토 | 26장 전체 검토 이미지의 순서/방향·야간 확대본 표본 확인 |

검토 이미지는 순서·방향을 보는 축소판이며 26장 모두의 확대 화질을 사용자 검수한 것은 아닙니다. 새 변환 도구를 실제 입력으로 실행한 결과이며 앱 코드를 바꾸지 않아 프런트/서버 테스트는 반복하지 않았습니다.

## 다음 단계

사용자가 contact-sheet.jpg와 필요한 확대본으로 순서·색감·품질을 검수합니다. 결과가 괜찮으면 다음 단계에서 별도 운영 환경을 준비합니다. production 생성·사진 업로드·실제 D1 연결은 아직 하지 않습니다. 표지·현재 검증 API의 가짜 파일·draft 상태는 유지됩니다.
