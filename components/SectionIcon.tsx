import type { LucideIcon } from "lucide-react";

type SectionIconProps = {
  icon: LucideIcon;
  accent: LucideIcon;
  tone: "teal" | "blue" | "amber" | "green" | "violet" | "coral" | "rose";
};

export function SectionIcon({ icon: Icon, accent: Accent, tone }: SectionIconProps) {
  return (
    <span className={`section-icon section-icon--${tone}`} aria-hidden="true">
      <Icon className="section-icon-main" />
      <span className="section-icon-accent">
        <Accent />
      </span>
    </span>
  );
}
