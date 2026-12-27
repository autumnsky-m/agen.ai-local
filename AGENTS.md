<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 작업 전에 읽을 것 (Codex 등)

`CLAUDE.md`를 자동으로 읽지 않는 도구는 **작업을 시작하기 전에 `CLAUDE.md`를 끝까지 읽습니다.** 요구사항은 `docs/PRD.md`, 작업 순서와 진행 상태는 `docs/ROADMAP.md`에 있습니다. `shrimp-rules.md`의 연동 전 설명은 지난 단계의 것이므로 `CLAUDE.md`와 다르면 `CLAUDE.md`를 따릅니다.

### 반드시 지킬 것

- Supabase는 `invoice-web`(ref `ccfgvervzljbqtsueyjq`)만 사용합니다. 같은 조직의 다른 프로젝트(`linktree.ai` 등)는 조회·변경하지 않고, 도구를 호출할 때마다 대상을 확인합니다.
- 비밀번호와 비밀 키는 대화로 받지 않고 사용자가 직접 입력하게 안내합니다. `.env*`의 값은 출력하지 않고 채워졌는지만 확인합니다. `SUPABASE_SECRET_KEY`에는 `NEXT_PUBLIC_`을 붙이지 않습니다.
- 데이터·계정·파일을 지우거나 운영 설정을 바꾸기 전에는 대상과 건수를 보여 주고 확인을 받습니다.
- 실제 고객·금액·사업자 정보, 대표 관리자 이메일, `docs/private/`의 내용(파일명 포함)은 저장소의 어떤 파일에도 적지 않습니다.
- Task 하나를 마치면 멈추고 지시를 기다립니다. 커밋·푸시·병합·배포는 요청받았을 때만 합니다.
- 커밋 메시지는 `.claude/commands/git/commit.md`의 형식을 따르고 AI 서명을 넣지 않습니다.
- 코드를 바꿨으면 `npm run check-all`과 `npm run build`를 통과한 뒤 `code-reviewer`로 검토합니다(Codex는 `.codex/agents/code-reviewer.toml`).
- 사용자에게는 한국어로 답합니다.
