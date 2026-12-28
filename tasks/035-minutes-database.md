# Task 035 회의록 테이블·접근 권한·저장 함수

2026-12-28 · [로드맵](../docs/ROADMAPS/ROADMAP_v2.md) 결정 27번 · `feat/minutes`

- [x] 035-A 기존 DB 확인, 암호화 백업 및 재검증
- [x] 035-B 회의록·업무·열람 정보와 저장 함수
- [x] 035-C 공개 사본·공유·파일 생성 횟수 제한

## 적용 절차

1. Supabase MCP의 대상은 매번 `invoice-web` (`ccfgvervzljbqtsueyjq`)로 고정한다. 실제 업무 DB이므로 다른 프로젝트를 조회하거나 `npm run test:db`를 실행하지 않는다.
2. 적용 전 [T026 절차](026-deploy-verify.md#백업-보관과-복구-범위)에 따라 저장소 밖 `%LOCALAPPDATA%\Agen.AI\Backups`에 현재 Windows 사용자용 DPAPI 백업을 만들고 별도 프로세스에서 확인한다. 실제 원문, 토큰, 키, 이미지 경로는 기록하거나 출력하지 않는다.
3. 마이그레이션과 역순 복구 SQL을 준비한다. `execute_sql`에서 잠금 대기 시간을 제한하고 BEGIN, 변경 SQL, 가상 자료 시험, ROLLBACK 순으로 검증한다. 빈 DB 전용인 기존 시험은 실제 소유자와 공급자 자료에 닿지 않게 격리한다. 대상·건수를 확인받은 뒤에만 `apply_migration`으로 적용한다.
4. `list_migrations`의 실제 버전과 파일명을 맞춘다. 변경 전후 업무 건수와 RLS·권한, `get_advisors`를 비교하고 `generate_typescript_types`로 public 타입을 갱신한다. 실패하면 다음 변경을 멈추고 원인을 확인한다.
5. 복구가 필요하면 새 쓰기를 멈추고 백업·대상·건수를 다시 확인받는다. C → B 순으로 각각 트랜잭션 안에서 복구 SQL을 검토·시험한다. 새 자료가 있으면 삭제하지 않고 별도 복구를 계획한다. 백업을 운영 DB에 통째로 덮어쓰지 않는다.
6. 화면은 로컬 개발 서버와 Playwright MCP에서 확인한다. 실제 계정 시험이 필요한 경우 임시 계정과 ‘검토-’ 자료만 사용하고 삭제 전 대상과 건수를 확인받는다. 기존 견적은 수정하지 않는다.

## 035-A 기준값과 검증

| 대상 | 적용 전 행 수 |
|---|---:|
| public.profiles | 1 |
| public.member_events | 2 |
| public.project_folders | 0 |
| public.trash_batches | 0 |
| public.quotes | 3 |
| public.quote_plans | 3 |
| public.quote_items | 1 |
| public.supplier | 1 |
| private.document_number_counters | 1 |
| private.transfers | 0 |
| private.supplier_image_versions | 2 |
| private.member_cleanup | 0 |
| private.quote_changes | 1 |
| Storage 이미지 | 2 |

- 업무 테이블 13개, 적용 SQL 11개, 이미지 2개의 백업 1개를 생성했다. 복호화한 바이트 대조 및 별도 프로세스에서 견적·안·품목 연결, PNG 형식, 마이그레이션 파일 일치와 건수를 확인했다. A 전후 행 수 변화가 없고 스키마 변경도 없다.
- Supabase Auth 계정·OTP·세션과 임시 접속·요청 제한 기록, 외부 설정은 포함하지 않는다. 같은 PC와 Windows 사용자 계정이 필요하다. [Supabase 백업 범위](https://supabase.com/docs/guides/platform/backups)와 [DPAPI 보호 범위](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.dataprotectionscope)를 참고한다.
- 사전 점검에서 [유출된 비밀번호 보호 미사용](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) 경고 1건과 미사용 인덱스 정보 1건을 확인했다. Google 로그인 설정은 유지한다.

## 035-B 저장과 권한

- 2026-12-28 사용자 확인 후 [minutes_storage](../supabase/migrations/20261228023959_minutes_storage.sql)를 적용했다. 테이블 3개, 인덱스 5개, RLS 정책 3개와 함수 23개(앱 호출 9개)를 추가했다. 기존 업무 건수와 보안 경고 수에 변화가 없다. 적용 버전을 대조하고 public 타입을 갱신했다.
- [권한·저장 검증](../supabase/tests/035_minutes.sql) 80건이 적용 전후 통과했다. 로그인 상태·수락 여부, 다른 문서의 업무 ID 혼입 시 전체 취소, 최신 버전 검사, 상태 보존, 문서 한도와 탈퇴 후 이름 유지를 확인했다. 첫 코드 검토에서 발견한 미저장 초안의 폴더가 복제 시 확정되는 문제를 수정했다.
- 기존 6개 파일은 같은 DB의 롤백 트랜잭션에서 앱 스키마 이름만 시험용으로 바꾸고 기존 마이그레이션을 재구성해 검증했다. 기존 대표 계정과 공급자는 그대로 두고 Storage 정책과 예약 상태는 읽기만 했다. pgTAP 96+90+36+23+15건과 024 내보내기 제한 검증이 통과했다. 최초 실행 시 예약 명령 비교 문자열에도 시험 스키마가 들어가 실패해 기존 예약 문자열 그대로 확인하도록 시험 절차를 바로잡았다.
- [B 복구 SQL](../supabase/rollback/035_minutes_storage.sql)은 C가 남아 있거나 새 테이블에 행이 있으면 중단한다. 적용 전 트랜잭션 안에서 복구 후 객체 제거를 확인하고 전체를 롤백했다.
- Playwright MCP로 비로그인 상태에서 목록·작성·프로젝트가 로그인으로 이동하며, 로컬 개발 전용 공개 예시가 PC 1440px와 휴대폰 360px에서 네 표만 표시하고 내부 메모나 상태가 나오지 않음을 확인했다. 잘못된 주소는 404였다. 실제 회원 가입·인증 변경은 하지 않았다. DB 연결 화면은 036 이후에 검증한다.

## 035-C 공유와 파일 생성 제한

- B 적용 후 업무 테이블 15개, SQL 12개, 이미지 2개로 추가 백업 1개를 만들었다. A와 같은 방식으로 읽기와 참조 관계를 확인했다. 두 백업 모두 저장소 밖에 보관한다.
- 2026-12-28 사용자 확인 후 [minutes_shares](../supabase/migrations/20261228024550_minutes_shares.sql)를 적용했다. 공유 사본 테이블과 정책 1개씩, 함수 11개를 추가했다. 공유 표시 함수와 요청 제한 함수 2개, 기존 내보내기 종류 제약 1개를 갱신했다.
- 최초 공유는 `p_link`를 생략한다. 갱신하려면 편집 화면에서 받은 현재 링크 ID가 필요하다. 갱신해도 만료 시각과 토큰을 유지하며, 중지·만료 후 다시 공유하면 새 링크와 720시간을 부여한다. 저장 또는 공유 검증이 실패하면 원본과 공개 사본을 함께 보존한다.
- 회원별 Word·PDF는 각각 60초에 10회, 공유 링크별 PDF는 20회다. 최초 검토에서 발견한 대기 중 만료 문제는 잠금 후 기한을 다시 확인하고 제한 기록까지 취소하도록 수정했다. 격리한 시험 스키마에서 기록 쓰기를 지연해 요청이 차단되고 횟수도 차감되지 않는 것을 확인했다.
- [공유 검증](../supabase/tests/035_minutes_shares.sql) 61건, [저장 검증](../supabase/tests/035_minutes.sql) 80건 및 [견적 파일 제한](../supabase/tests/024_export_limits.sql)을 적용 전후 통과했다. 신규 두 마이그레이션을 포함한 격리 시험에서 기존 pgTAP 260건도 통과했다. [C 복구 SQL](../supabase/rollback/035_minutes_shares.sql)은 사본이나 관련 제한 기록이 남아 있으면 중단한다. 사본이 없는 조건에서 적용 전 원상 복구를 검증했다.
- 최종 DB와 로컬 마이그레이션 13개 일치. 신규 테이블 4개 모두 RLS 적용, 직접 쓰기 불가. 새 public 함수 14개 중 승인 회원용 12개, 서버 전용 2개이며 익명 사용자가 직접 호출할 수 있는 함수는 없다. [공개 스키마 타입](../src/lib/supabase/database.types.ts)을 갱신했다.
- 기존 13개 업무 테이블과 Storage 객체의 건수는 기준값과 동일하다. 신규 4개 테이블은 모두 0건이다. Supabase의 기존 보안 경고 1건과 [미사용 인덱스 안내](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) 1건 외에 추가 경고는 없었다. 실제 링크 발급·화면 저장·문서 다운로드 연동이나 웹 배포는 진행하지 않았다.
- 최종 `npm run check-all`(47개 파일, 365건), `npm run build`, `git diff --check` 통과. B와 C 코드 검토에서 나온 경고 각 1건을 수정했고 최종 검토 결과는 Critical 0건, Warning 0건이다.

## T036-1-A에 전달할 사항

생성 타입의 `list_minutes_rows.written_on`은 문자열이지만 작성일이 비어 있는 초안에서는 SQL이 null을 반환할 수 있다. 저장소에서 응답을 검증할 때 빈 날짜를 처리한다. `open_new_minutes`와 `duplicate_minutes`도 각각 잘못된 입력, 대상 없음에 null을 반환할 수 있다. 공유 링크는 최초 발급 시에만 `p_link`를 생략하고 갱신 시 현재 링크 ID를 전달한다.
