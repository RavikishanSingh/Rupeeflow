import React from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Download,
  Gift,
  HeartPulse,
  Home,
  Layers,
  Moon,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Users,
  Utensils,
  Wallet,
  X,
  Zap,
} from 'lucide-react-native';

export type IconName =
  | 'home'
  | 'list'
  | 'users'
  | 'wallet'
  | 'chart'
  | 'plus'
  | 'settings'
  | 'search'
  | 'close'
  | 'check'
  | 'check-circle'
  | 'bell'
  | 'chevron-right'
  | 'chevron-left'
  | 'arrow-up-right'
  | 'arrow-down-left'
  | 'utensils'
  | 'basket'
  | 'car'
  | 'bag'
  | 'bolt'
  | 'heart'
  | 'book'
  | 'film'
  | 'gift'
  | 'repeat'
  | 'tag'
  | 'shield'
  | 'download'
  | 'share'
  | 'trash'
  | 'edit'
  | 'sparkles'
  | 'clock'
  | 'alert'
  | 'moon'
  | 'sun'
  | 'refresh'
  | 'scan'
  | 'layers';

interface IconProps {
  name: IconName | string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  home: Home,
  list: ReceiptText,
  users: Users,
  wallet: Wallet,
  chart: BarChart3,
  plus: Plus,
  settings: Settings,
  search: Search,
  close: X,
  check: Check,
  'check-circle': CheckCircle2,
  bell: Bell,
  'chevron-right': ChevronRight,
  'chevron-left': ChevronLeft,
  'arrow-up-right': ArrowUpRight,
  'arrow-down-left': ArrowDownLeft,
  utensils: Utensils,
  basket: ShoppingBasket,
  car: Car,
  bag: ShoppingBag,
  bolt: Zap,
  heart: HeartPulse,
  book: BookOpen,
  film: Clapperboard,
  gift: Gift,
  repeat: ArrowLeftRight,
  tag: Tag,
  shield: ShieldCheck,
  download: Download,
  share: Share2,
  trash: Trash2,
  edit: Pencil,
  sparkles: Sparkles,
  clock: Clock,
  alert: AlertCircle,
  moon: Moon,
  sun: Sun,
  refresh: RefreshCw,
  scan: ScanLine,
  layers: Layers,
};

/**
 * Crisp Lucide vector icon adapter (consistent 24x24 optical weight everywhere).
 */
export function Icon({ name, size = 20, color = '#0F1F18', strokeWidth = 1.95 }: IconProps) {
  const Component = ICON_MAP[name] ?? Tag;
  return <Component size={size} color={color} strokeWidth={strokeWidth} />;
}
