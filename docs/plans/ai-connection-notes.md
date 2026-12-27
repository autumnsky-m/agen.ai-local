# AI 연결 방식 메모 (Task 027용)

2026-12-23에 확인한 내용입니다. AI 단계(Task 027)에서 다시 확인하고 결정합니다.

- 원하는 방식: [Open Design](https://github.com/nexu-io/open-design/blob/main/QUICKSTART.md)처럼 `Local CLI`(본인 구독, PC의 도우미 프로그램이 AI 도구를 실행, PC 전용) 또는 `BYOK`(본인 API 키, 우리 서버 경유)를 선택. 서비스 쪽은 AI 요금을 내지 않음.
- Claude: 앱이 claude.ai 로그인을 받거나 토큰을 보관·중계할 수 없음([정책](https://code.claude.com/docs/en/legal-and-compliance)). PC의 도우미가 `claude`를 실행하는 경우는 명시가 없음. `claude -p`는 [구독 한도에서 차감](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan).
- Codex: 서버에서 운영하는 서비스에 적용되는 조건은 확인하지 못함.
- Gemini CLI: 개인 구독은 2026-06-18부터 중단, [Antigravity CLI로 전환](https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/). 외부 앱의 실행 허용 여부는 미확인.
- Chrome: 공개 사이트가 PC의 프로그램에 접속하면 [권한 창](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)이 뜸.
- 도우미 보안: 사용자 PC 안에서만 접속, 우리 사이트의 요청만 허용, AI 도구의 파일·명령 실행 끄기.
- 지킬 것: 고객사명·담당자는 보내지 않음, 금액은 `src/lib/quote/calculate.ts`가 계산, 저장은 `src/lib/quote-store/`로만.
- 바꿀 문서: PRD "AI 자동화", ROADMAP Task 027~030과 결정 15번.

## Open Design 코드 확인 (2026-12-27)

내 PC에 받아 둔 Open Design의 코드와 문서를 읽은 결과입니다. 실행해 보지는 않았습니다.

- 방식 세 가지: `Local CLI`(PC의 daemon이 설치된 CLI를 실행하고 로그인은 CLI의 것을 씀), `BYOK`(키를 브라우저 `localStorage`에 두고 PC의 daemon이 AI 회사로 전달), MCP(AI 도구가 Open Design을 호출). 자체 계정 서비스(AMR)도 따로 있음.
- 실행 (`apps/daemon/src/runtimes/defs/`), 프롬프트는 셋 다 표준 입력:
  - Claude: `claude -p --input-format stream-json --output-format stream-json`, 로그인 확인 `claude auth status`
  - Codex: `codex exec --json --skip-git-repo-check`, 로그인 확인 `codex login status`
  - Antigravity: `agy -p -`, 로그인 확인 명령 없이 `--log-file`로 실패 원인 판별 (코드에 적힌 기준은 `agy` 1.0.3)
- 화면과 daemon은 같은 PC에서 돕니다. daemon은 기본적으로 같은 PC·사설망의 요청만 받고, 배포용 정적 빌드에는 daemon으로 넘기는 규칙이 없습니다. **배포한 웹이 방문자 PC의 daemon에 접속하는 코드는 찾지 못했으므로** 그 연결은 Task 043-1에서 직접 시험해야 합니다.
- 따라 하지 않을 것: AI 도구의 권한 전부 허용(`bypassPermissions`, Windows의 `danger-full-access`), PC의 API 키 환경 변수를 그대로 넘기기.
- 참고할 것: CLI마다 설정 객체 하나와 공통 실행부, 연결 확인은 설치 → 로그인 → 짧은 시험 요청(`Reply with only: ok`, 제한 45초).

## 웹 사용자의 구독 사용 방법 비교와 결정 (2026-12-27)

결정: **PC 도우미를 유지**합니다. **Codex가 메인, Antigravity가 보조**이고 Claude는 나중으로 미룹니다. 웹에서 내 PC로의 연결이 안 되거나 너무 불편하면 데스크톱 앱으로 바꿉니다. 근거 표는 [ROADMAP_v2 "AI 연결 조건"](../ROADMAPS/ROADMAP_v2.md#ai-연결-조건)에 있습니다.

| 방법 | 확인한 내용 | 결과 |
| --- | --- | --- |
| 웹 서버가 구독 로그인을 받아 호출 | ChatGPT "Sign in with ChatGPT"의 요금제 사용은 서버에 올린 앱이면 [관심 신청서](https://openai.com/form/sign-in-with-chatgpt-interest/)가 필요하고 [일부 제휴사](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)만 가능. Claude는 사전 승인 필요 | 제외 |
| 복사·붙여넣기 | 구독 종류와 관계없이 가능, 설치 없음, 사용자가 두 번 옮겨야 함 | 채택하지 않음. 도우미가 안 될 때의 대안 |
| 커넥터(사용자의 AI 앱이 저희 서비스를 호출) | [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)는 무료(1개)·Pro·Max 가능. [ChatGPT](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt)는 도움말상 Business·Enterprise·Edu. [Gemini](https://support.google.com/gemini/answer/17209137?hl=en)는 미국만. 로그인 허용은 [Supabase OAuth 서버](https://supabase.com/docs/guides/auth/oauth-server/getting-started)(베타)로 가능 | 채택하지 않음 |
| PC 도우미 | 버튼 한 번으로 생성. 사용자마다 설치 필요, PC 전용 | **채택** |
| 데스크톱 앱 | 웹과 서버는 두고 앱 안에 도우미를 넣음. 연결 문제만 해결 | 예비안 |

- Open Design처럼 전부 PC에서 돌리는 방식은 회원 공유와 고객 링크 때문에 서버가 필요해 그대로 쓸 수 없습니다. 서버용 비밀 키는 내려받는 앱에 넣지 않습니다.
- Claude를 나중에 넣을 때: `claude -p --output-format json --json-schema`, 로그인 확인 `claude auth status`, 도구 차단 `--tools ""`, 기록 남기지 않기 `--no-session-persistence`, PC의 API 키 환경 변수는 제외. 넣기 전에 약관을 다시 확인하고 Anthropic 문의를 검토합니다.
