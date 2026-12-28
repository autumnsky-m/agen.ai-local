import { MissingDocument } from "@/components/sections/missing-document"

export default function NotFound() {
  return (
    <MissingDocument
      pageTitle="견적 작성"
      title="견적을 찾을 수 없습니다"
      href="/quotes"
      action="프로젝트 목록으로"
    />
  )
}
