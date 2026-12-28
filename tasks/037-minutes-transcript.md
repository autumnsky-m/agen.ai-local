# Task 037 전사본 파일 올리기

2026-12-28 · F019 · 선행 [036-1](036-1-minutes-storage.md) · [회의록 로드맵](../docs/ROADMAPS/ROADMAP_v2.md)

## 명세와 수락 기준

- [x] TXT·SRT의 UTF-8과 CP949를 읽고 SRT에서 순번만 제거한다. DOCX는 브라우저에서 글자만 추출한다. [U][P]
- [x] 한 파일 10MB, 메모 15만 자, 문서 전체 800KiB를 검사하고 실패하면 기존 입력을 보존한다. [U][P]
- [x] 기존 메모에 이어 붙이거나 바꾸거나 취소할 수 있다. 원본과 그림, 파일명은 저장하지 않는다. [P]

## 관련 파일과 구현 단계

- [x] `src/lib/minutes/transcript.ts`에서 파일 검사와 텍스트 변환, 반영 전 검사를 구현한다.
- [x] `src/components/sections/minutes-editor/meeting-memo.tsx`의 예시 선택 UI에 실제 불러오기를 연결한다.
- [x] 자동 검사, 브라우저 검증, 빌드와 코드 검토를 마치고 로드맵을 갱신한다.

## 테스트 체크리스트

- [x] Vitest로 한글 인코딩, 시간과 화자, 숫자 대사, 빈 파일, 손상, 암호화, 형식 불일치와 경곗값을 확인한다.
- [x] Playwright MCP로 PC와 휴대폰에서 메모 유지, 선택과 취소, 한도 안내, 그림이 들어간 DOCX를 불러와 저장한 뒤 다시 열기를 확인한다.

## 진행 기록

- 2026-12-28 사용자와 파일 하나의 크기를 최대 10MB로 정했다. 가상 회의 자료만 사용한다.

## 브라우저 확인

- [PC 메모](../.playwright-mcp/t037-memo-pc.png) · [PC 선택 창](../.playwright-mcp/t037-import-pc.png) · [휴대폰 메모](../.playwright-mcp/t037-memo-mobile.png) · [휴대폰 선택 창](../.playwright-mcp/t037-import-mobile.png) · [이어 붙이기 한도](../.playwright-mcp/t037-limit.png)
- 로컬 Next.js와 가상 회원·저장소에서 Playwright MCP로 확인했다. 빈 메모에는 자동 반영하고, 기존 메모가 있으면 이어 붙이기·바꾸기·취소를 제공한다. 320px에서도 긴 파일명이 버튼을 밀어내지 않았다. 읽는 도중 취소하고 같은 이름의 파일을 다시 선택하는 흐름도 확인했다.
- 자막 순번 제거와 화자 표시, 한글 CP949 확장 글자, 이모지를 포함한 150,000자, 이어 붙이기 초과 시 바꾸기 허용을 확인했다. 전체 800KiB를 넘기면 다른 입력과 메모가 모두 유지됐다.
- 빈 파일·잘못된 자막·손상된 DOCX·암호화 서명·다른 확장자·깨진 글자·150,001자·10MB 초과의 여덟 경우 모두 기존 메모가 보존됐다.
- 그림이 포함된 1,560,890바이트 Word 문서에서 본문만 가져왔다. 저장 요청 445바이트에 원본·그림·파일명이 없었고 새로고침 후에도 같은 메모가 보였다.
- [Mammoth 공식 문서](https://github.com/mwilliamson/mammoth.js)와 npm 등록 정보, 설치본의 브라우저 입력 형식을 대조했다. Context7 연결은 사용할 수 없었다. 원본은 기기에서 처리하고 HTML 변환 없이 글자만 읽는다.
- [JSZip의 스트림 API](https://stuk.github.io/jszip/documentation/api_zipobject/internal_stream.html)로 DOCX의 본문과 참조 정보만 읽으며 압축 해제 중 합계 10MB를 초과하면 중단한다. 별도 워커의 처리 시간은 20초로 제한한다. 응답을 늦춘 시험에서도 이전 메모가 보존됐다.
- Word에서 Shift+Enter로 구분한 발언과 강제 개행을 유지한다. PC 브라우저에서 압축된 DOCX의 화자 줄바꿈과 그림이 포함된 문서의 저장·재열기를 다시 확인했다.

## 변경 사항 요약

- [전사본 선택](../src/components/sections/minutes-editor/transcript-import.tsx)에서 파일을 [워커](../src/lib/minutes/transcript.worker.ts)로 전달한다. [파일 변환](../src/lib/minutes/transcript.ts)과 [Word 본문 처리](../src/lib/minutes/transcript-docx.ts)를 분리하고, 메모 반영 전에 기존 저장 검사와 같은 규칙을 쓴다.
- 새 자동 시험 27건을 포함해 `npm run check-all` 51개 파일 413건과 `npm run build`를 통과했다. 첫 코드 검토의 Critical 0건, Warning 2건 중 Word 개행과 압축 해제 한도를 보완해 재검토에서 각각 0건을 확인했다. 운영 DB 변경과 배포는 하지 않았다.
