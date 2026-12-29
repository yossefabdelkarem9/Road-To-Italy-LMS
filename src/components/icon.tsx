import { BarChart3, Bell, BookOpen, CalendarDays, ClipboardList, CreditCard, Database, FileText, GraduationCap, Home, LayoutDashboard, LineChart, LogOut, MessageCircleQuestion, MessagesSquare, Settings, Target, Timer, UserRound, Users, UsersRound, Video } from 'lucide-react'

const ICONS = { chart: BarChart3, bell: Bell, book: BookOpen, calendar: CalendarDays, exam: ClipboardList, money: CreditCard, bank: Database, file: FileText, cap: GraduationCap, home: Home, dash: LayoutDashboard, line: LineChart, logout: LogOut, question: MessageCircleQuestion, chat: MessagesSquare, settings: Settings, target: Target, timer: Timer, user: UserRound, users: Users, team: UsersRound, video: Video }
export type IconName = keyof typeof ICONS
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) { const I = ICONS[name]; return <I aria-hidden className={`shrink-0 ${className}`} strokeWidth={1.75} /> }
