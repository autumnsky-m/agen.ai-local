# 원격 저장소를 `agen.ai-local`로 교체

## Context

이 폴더의 `origin`은 `https://github.com/autumnsky-m/invoice-web.git`(공개)에 연결되어 있습니다. 폴더 이름과 같은 새 저장소 `agen.ai-local`을 만들어 연결합니다.

결정 사항: 기존 연결 제거, 새 저장소는 **공개**, 빈 저장소는 사용자가 웹에서 생성, 미커밋 문서는 커밋 후 함께 올림.

바꾸면 달라지는 것:

- 이 폴더에서 push해도 `invoice-web`에는 반영되지 않습니다. README 기준으로 Vercel 배포는 GitHub `main`에 연결하므로, Vercel이 `invoice-web`을 보고 있다면 이후 배포(Task 046 등) 전에 연결 저장소를 바꾸거나 `invoice-web` 원격을 다시 추가해야 합니다.
- 로컬 `main`의 수정 커밋 4개는 `invoice-web`에 올라간 적이 없습니다. 새 저장소에만 올라가며 배포되지는 않습니다.
- GitHub의 `invoice-web` 저장소 자체는 지우거나 바꾸지 않습니다.

공개 전 점검 결과 (전체 이력): 비밀 키·토큰 형식 없음, 사업자 번호는 `000-00-00000` 자리표시자뿐, 커밋 작성자는 GitHub noreply 주소, `.mcp.json`의 키는 환경 변수 참조, `docs/private/`와 `.env.local`은 이력에 없음.

## 실행 순서

1. **문서 커밋** (`feat/minutes`)
   - 대상: `CLAUDE.md`, `docs/PRD.md`, `docs/ROADMAPS/ROADMAP_v2.md`, `docs/plans/compiled-growing-zebra-of-*.md`, `shrimp-rules.md`, `tasks/043-2-ai-length-usage.md`, 이 계획 파일
   - 커밋 전 diff에서 실제 고객·금액·사업자 정보와 비밀 값이 없는지 확인
   - 형식은 `.claude/commands/git/commit.md`를 따르고 AI 서명을 넣지 않음. 문서만 바뀌므로 코드 검증·리뷰는 생략
2. **빈 저장소 생성 (사용자)**: <https://github.com/new>
   - Owner `autumnsky-m`, 이름 `agen.ai-local`, **Public**
   - README, .gitignore, License는 **추가하지 않음**
3. **생성 확인**: `git ls-remote https://github.com/autumnsky-m/agen.ai-local.git` 이 오류 없이 빈 결과인지 확인. 확인 전에는 기존 원격을 건드리지 않음
4. **원격 교체**
   ```bash
   git remote remove origin
   git remote add origin https://github.com/autumnsky-m/agen.ai-local.git
   ```
5. **push**: `main`을 먼저 올려 기본 브랜치로 만든 뒤 나머지 로컬 브랜치 전부를 올림
   ```bash
   git push -u origin main
   git push -u origin --all
   ```
   로그인 창이 뜨면 사용자가 직접 로그인합니다.

## 검증

- `git remote -v`에 `agen.ai-local`만 표시
- `git ls-remote --heads origin`의 브랜치와 커밋이 `git for-each-ref refs/heads`와 일치
- `git status -sb`가 `feat/minutes...origin/feat/minutes`이고 남은 변경 없음
- 저장소가 공개이고 기본 브랜치가 `main`인지 확인

## 되돌리기

```bash
git remote add invoice-web https://github.com/autumnsky-m/invoice-web.git
```
