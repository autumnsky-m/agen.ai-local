import { MissingDocument } from "@/components/sections/missing-document"

export default function NotFound() {
  return (
    <MissingDocument
      pageTitle="회의록 작성"
      title="회의록을 찾을 수 없습니다"
      href="/minutes"
      action="회의록 목록으로"
    />
  )
}
