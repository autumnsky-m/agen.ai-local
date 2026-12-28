import { Fragment, type ReactNode } from "react"
import type { Node as DocNode } from "prosemirror-model"

import {
  numberLines,
  toDocument,
  topicRoles,
  type Kind,
  type LineAttrs,
} from "@/lib/minutes/outline"
import type { PublicMinutes } from "@/lib/minutes/public"
import { cn } from "@/lib/utils"

// 편집기의 줄·글자 해석과 번호 계산을 그대로 쓰고 편집용 DOM은 만들지 않습니다.
function formattedText(line: DocNode) {
  const parts: ReactNode[] = []
  line.forEach((child, pos) => {
    let text: ReactNode = child.text
    for (const mark of child.marks) {
      switch (mark.type.name) {
        case "bold":
          text = <strong>{text}</strong>
          break
        case "italic":
          text = <em>{text}</em>
          break
        case "strike":
          text = <s>{text}</s>
          break
        case "highlight":
          text = (
            <mark className="rounded bg-yellow-300/50 text-inherit">
              {text}
            </mark>
          )
          break
        case "code":
          text = <code className="rounded bg-muted px-1">{text}</code>
          break
        case "link":
          text = (
            <a
              href={mark.attrs.href}
              target="_blank"
              rel="noreferrer noopener nofollow"
              className="text-primary underline underline-offset-4"
            >
              {text}
            </a>
          )
          break
      }
    }
    parts.push(<Fragment key={pos}>{text}</Fragment>)
  })
  return parts
}

const tags = {
  heading: "h3",
  subheading: "h4",
  minor: "h5",
  quote: "blockquote",
  code: "pre",
  bullet: "p",
  number: "p",
  check: "p",
  paragraph: "p",
  divider: "hr",
} as const satisfies Record<Kind, string>

export function MeetingBody({ topics }: Pick<PublicMinutes, "topics">) {
  const doc = toDocument(topics)
  const numbers = numberLines(doc)
  const rows: ReactNode[] = []
  doc.forEach((node, pos) => {
    const { kind, indent, role, checked, note } = node.attrs as LineAttrs
    const Tag = tags[kind]
    const marker =
      kind === "number"
        ? numbers.get(pos) + "."
        : kind === "bullet"
          ? "•"
          : kind === "check"
            ? checked
              ? "☑"
              : "☐"
            : null
    rows.push(
      <div
        key={pos}
        className={cn(
          indent === 1 && "ml-5",
          indent === 2 && "ml-10",
          kind === "heading" && "mt-5 first:mt-0"
        )}
      >
        {kind === "divider" ? (
          <hr className="my-3" />
        ) : (
          <Tag
            className={cn(
              "min-h-6 whitespace-pre-wrap",
              kind === "heading" && "text-base font-bold",
              kind === "subheading" && "mt-2 font-semibold",
              kind === "minor" && "font-semibold",
              kind === "code" &&
                "rounded-md bg-muted px-3 py-1 font-mono text-sm",
              kind === "quote" &&
                "border-l-3 border-primary/50 pl-3 text-muted-foreground",
              marker && "flex gap-2",
              checked && "text-muted-foreground line-through"
            )}
          >
            {role && (
              <span className="mr-2 inline-block rounded-md bg-accent px-2 py-0.5 align-middle text-xs font-semibold text-accent-foreground">
                {topicRoles[role]}
              </span>
            )}
            {marker && (
              <span className="shrink-0 text-primary tabular-nums">
                {marker}
              </span>
            )}
            <span>{formattedText(node)}</span>
          </Tag>
        )}
        {note && (
          <p className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">
            <span className="mr-2 font-semibold">비고</span>
            {note}
          </p>
        )}
      </div>
    )
  })
  return rows
}
