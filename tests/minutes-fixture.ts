import type { MinutesFormValues } from "@/lib/validations/minutes"
import type { MinutesListRow } from "@/lib/minutes/list"

import { emptyMinutes } from "@/lib/minutes/empty"
export { emptyMinutes } from "@/lib/minutes/empty"

type MinutesFixture = MinutesListRow & MinutesFormValues

// 목록 검색과 문서 서식, 공개 범위 단위 시험에서만 사용한다.
export const minutesFixtures: MinutesFixture[] = [
  {
    ...emptyMinutes("김하늘", "2026-12-24", "겨울빛 축제"),
    id: "example-1",
    status: "draft",
    title: "개막식 동선과 현장 인력 배치",
    meetingDate: "2026-12-24",
    startTime: "14:00",
    endTime: "15:30",
    agenda: "입장 대기 구역과 안내 인력 배치를 정합니다.",
    location: "기획 회의실",
    attendees: ["김하늘", "이도윤", "한지우"],
    topics: [
      {
        title: "개막식 입장 동선",
        role: "decision",
        note: "시설팀과 표지 위치 최종 확인",
        subtopics: [
          {
            title: "입장 대기 구역",
            details: [
              "일반 입장과 사전 예약 대기 줄을 분리합니다.",
              "광장 입구로 안내 표지를 옮깁니다.",
            ],
          },
        ],
      },
    ],
    decisions: ["일반 입장과 사전 예약 대기 줄을 분리합니다."],
    unresolved: [{ issue: "우천 시 대기 장소", reason: "시설팀 협의 필요" }],
    nextAgenda: "우천 시 운영 계획 검토",
    memo: "입구가 한 곳이라 개막 직전에는 혼잡할 수 있어요.\n일반 입장과 사전 예약 줄을 분리하고, 안내 표지는 광장 입구로 옮기기로 했습니다.\n\n이도윤 님이 개막 전날 표지 위치를 확인해 주세요. 우천 시 대기 장소는 시설팀과 협의가 필요합니다.",
    tasks: [
      {
        id: "e97c5054-949a-4ea4-9d36-a7120156802f",
        content: "안내 표지 위치 확인",
        assignee: "이도윤",
        due: "개막 전날",
        status: "pending",
      },
    ],
  },
  {
    ...emptyMinutes("이도윤", "2026-12-22", "봄맞이 팝업 스토어"),
    id: "example-2",
    status: "shared",
    title: "공간 구성과 시안 검토",
    meetingDate: "2026-12-22",
    startTime: "10:00",
    endTime: "11:00",
    agenda: "공간별 전시 구성과 제작 일정을 검토합니다.",
  },
  {
    ...emptyMinutes("한지우", "2026-12-18"),
    id: "example-3",
    status: "draft",
    title: "주간 운영 회의",
    meetingDate: "2026-12-18",
    startTime: "09:30",
    endTime: "10:00",
  },
  {
    ...emptyMinutes("김하늘", "2026-12-16", "겨울빛 축제"),
    id: "example-4",
    status: "shared",
    title: "협력사 일정 조율",
    meetingDate: "2026-12-16",
    startTime: "16:00",
    endTime: "17:00",
  },
  {
    ...emptyMinutes("이도윤", "2026-11-20", "가을 디자인 마켓"),
    id: "example-5",
    status: "expired",
    title: "행사 결과와 개선 사항",
    meetingDate: "2026-11-20",
  },
]
