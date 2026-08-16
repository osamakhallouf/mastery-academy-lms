import { BarChart3, ClipboardList, PenLine, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface MethodologyPillar {
  title: string;
  description: string;
  icon: LucideIcon;
}

interface MethodologySectionProps {
  title: string;
  subtitle: string;
  pillars: MethodologyPillar[];
}

export function MethodologySection({
  title,
  subtitle,
  pillars,
}: MethodologySectionProps) {
  return (
    <section id="methodology" className="bg-white py-14 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-6">
        <div className="max-w-2xl mx-auto text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold text-[#1e293b] mb-3">
            {title}
          </h2>
          <p className="text-slate-600">{subtitle}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {pillars.map(({ title: pillarTitle, description, icon: Icon }) => (
            <div
              key={pillarTitle}
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6 md:p-8 shadow-sm"
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#1e293b] text-[#d4af37] mb-4">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold text-[#1e293b] mb-2">
                {pillarTitle}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export const methodologyIcons = {
  needsAnalysis: ClipboardList,
  programDesign: PenLine,
  expertDelivery: Users,
  measurableImpact: BarChart3,
} as const;
