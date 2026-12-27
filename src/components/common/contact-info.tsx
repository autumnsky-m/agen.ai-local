import { siteConfig } from "@/config/site"

export function ContactInfo({ condition }: { condition?: string }) {
  return (
    <p className="text-sm leading-6 text-balance break-keep text-muted-foreground">
      {condition && <span className="block sm:inline">{condition} </span>}
      {siteConfig.contact}
    </p>
  )
}
