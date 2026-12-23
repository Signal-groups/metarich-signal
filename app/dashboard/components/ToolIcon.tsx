import {
  ArrowLeftRight, BarChart3, BookOpen, Calculator, CarFront, ClipboardCheck, FileSearch, GraduationCap,
  Hospital, MessageSquareText, PieChart, Pill, Scale, ScrollText, Search, ShieldCheck, Stethoscope,
  type LucideIcon,
} from "lucide-react"

const ICONS: Record<string, LucideIcon> = {
  cafe: BookOpen, search: Search, hospital: Hospital, pill: Pill, crash: Scale, chart: BarChart3,
  "calculator-car": CarFront, code: FileSearch, compare: ArrowLeftRight, surgery: Stethoscope,
  document: ScrollText, checklist: ClipboardCheck, shield: ShieldCheck, calculator: Calculator,
  finance: PieChart, exam: GraduationCap, dm: MessageSquareText,
}

export default function ToolIcon({ icon, size = 20 }: { icon: string; size?: number }) {
  const Icon = ICONS[icon] ?? Search
  return <Icon size={size} strokeWidth={1.75} aria-hidden />
}
