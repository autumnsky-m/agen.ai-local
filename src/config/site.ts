/**
 * 사이트 전역 설정
 * 사이트 이름·설명·주소를 이 파일 한 곳에서 관리합니다.
 * 헤더, 푸터, 메타데이터(SEO), sitemap, robots가 모두 이 값을 참조합니다.
 *
 * 고객용 화면에는 이동 메뉴가 없으므로(PRD "메뉴 구조") 메뉴 설정을 두지 않습니다.
 */
export const siteConfig = {
  name: "Agen.AI",
  description: "전달받은 문서를 확인하고 내려받을 수 있습니다.",
  contact: "견적서를 보내 드린 담당자에게 문의해 주세요.",
  preview: "/agen-preview.png",
  /** 배포 주소 — 환경 변수 NEXT_PUBLIC_SITE_URL로 덮어쓸 수 있습니다. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "ko_KR",
} as const

export type SiteConfig = typeof siteConfig
