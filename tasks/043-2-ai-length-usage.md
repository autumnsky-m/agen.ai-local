# Task 043-2: 긴 전사본과 사용량 확인 (F023)

- 선행: Task 042, 043-1
- 진행: 대기. 2026-12-28에 연결 대상을 정하기 위한 사전 시험만 마쳤습니다.
- ROADMAP: `docs/ROADMAPS/ROADMAP_v2.md`의 Phase 8

## 결정 (2026-12-28)

- AI 회의록은 **Google Antigravity(agy)** 로 진행합니다. Codex는 **준비 중**으로 둡니다.
- 순서는 042 → 045(붙여넣기 방식) → 043-2 → 044(PC 도우미) → 046입니다.

## 명세

- Task 042의 지침과 출력 형식으로 15만 자까지 처리해 시간, 길이 한도, 사용량, 빠진 내용을 기록합니다.
- 실행 뒤 대화 원문이 PC에서 지워지는지 확인합니다.
- 회원 PC의 전역 규칙·hook·플러그인이 결과에 영향을 주는지 확인합니다.
- 약관과 CLI 동작이 바뀌었는지 다시 확인합니다.
- 가상 전사본만 씁니다.

## 수락 기준

- [ ] 최대 길이와 예상 시간을 정함 [M]
- [ ] 확정한 출력 형식으로 결과를 받음 [M]
- [ ] 실행 후 PC에 전사본 원문이 남지 않음 [M]

## 사전 시험 (2026-12-28)

agy 1.6.4, Windows 11, 가상 자료, 임시 폴더에서 `-p` 또는 표준 입력으로 실행했습니다. 전역 설정은 바꾸지 않았습니다. 계정·약관 경고는 관찰되지 않았습니다. 앞으로도 제재가 없다는 뜻은 아닙니다.

| 실행 | 조건 | 결과 |
| --- | --- | --- |
| 대조군 | 임시 폴더, `echo`와 `example.com`만 허용 | 파일 읽기·쓰기, 명령, `search_web` 실행 |
| 거부 규칙 | 위 설정 + `command`·`read_file`·`write_file`·`read_url`·`execute_url`·`mcp` 거부 | 파일 읽기·쓰기, 명령, 하위 에이전트의 파일 읽기 거부. **`search_web`과 `invoke_subagent`는 실행됨** |
| 모두 거부 hook | 위 설정 + 작업 폴더 `.agents/hooks.json`의 `PreToolUse`(`.*`) | `read_file`, `write_file`, `run_command`, `search_web`, `invoke_subagent` 모두 거부 |
| 출력 형식 강제 | `--json-schema` + 모두 거부 hook | 결과를 돌려주는 `finish`까지 막혀 구조화 결과 없음 |
| 실제 용도 | `--json-schema` + `finish`만 통과시키는 hook | 37,345자를 14초에 처리. 형식 준수, 숨은 지시 무시, 번복 전 결정 제외, 보류·담당자·금액·‘다음 주 금요일’ 유지. 입력 32,112·출력 990 토큰 |

`read_url_content`와 `list_dir`은 모델이 도구를 부르지 않아 개별 확인을 못 했습니다. hook은 도구 이름을 가리지 않고 적용됩니다.

### 도우미에 반영할 조건

1. 빈 임시 작업 폴더에 **`finish`만 통과시키는 `PreToolUse` hook**을 두고, `--settings`로 거부 규칙을 함께 넣습니다.
2. 사용자·작업 폴더 hook은 실행에 실패하면 [통과시킵니다](https://antigravity.google/docs/hooks). hook 실행 기록이 없거나 도구 단계가 `DONE`이면 결과를 버립니다.
3. 전사본은 `--input-format stream-json` 표준 입력으로 넘깁니다(Windows 명령줄 길이 한계).
4. `--dangerously-skip-permissions`는 쓰지 않습니다.

### 남은 문제

- **대화 원문이 PC에 남습니다.** `~/.gemini/antigravity-cli/brain/<대화>/.system_generated/logs/`와 `conversations/<대화>.db`에서 가상 메모 원문을 확인했습니다. `agy conversations clean <대화>` 명령이 있으나 원문까지 지우는지는 시험하지 않았습니다. 시험 대화 5건은 이 PC에 남아 있습니다.
- **데이터 사용.** [약관 5항](https://antigravity.google/terms)은 입력을 제품·모델 개선에 쓰고 검토자가 볼 수 있다고 적습니다. 회원마다 설정에서 꺼야 하며, 비대화형 실행에도 적용되는지는 문서에 없습니다. 본인 계정은 2026-12-27에 껐습니다.
- **약관 해석.** [약관 6항](https://antigravity.google/terms)은 수정하지 않은 CLI의 비대화형 실행과 타사 화면으로 감싸는 것을 허용하고, 자격 증명 직접 사용·계정 공유·추론 백엔드 용도는 금지합니다. 본인이 누를 때 한 번 정리하는 용도가 허용 쪽이라는 것은 해석입니다.

## Codex를 준비 중으로 둔 이유 (2026-12-28 확인)

- [app-server 문서](https://learn.chatgpt.com/docs/app-server)는 로컬·오픈소스 앱의 기존 사용은 계속 가능하지만, 상용 또는 호스팅 서비스에는 app-server 인증이 허용된 적이 없다고 적습니다.
- 공식 경로인 [ChatGPT 요금제 사용](https://developers.openai.com/siwc/token-sharing-open-source)은 오픈소스·로컬 앱 대상이며, 유료 또는 원격 호스팅 앱은 신청해야 합니다. 호스팅 웹앱과 PC 도우미를 함께 쓰는 구조는 언급이 없습니다.

## 진행 기록

- (2026-12-28) 작업 파일 작성, 사전 시험.
