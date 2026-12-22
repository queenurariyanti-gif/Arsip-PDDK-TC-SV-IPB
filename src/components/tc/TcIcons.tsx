import {
  Archive,
  Briefcase,
  Cake,
  Calendar,
  CheckSquare,
  FileText,
  Folder,
  Home,
  Link2,
  Mail,
  Network,
  Sparkles,
  Star,
  Table2,
  Users,
} from 'lucide-react';
import type { TcIconName } from '../../tcTypes';

export const TC_ICON_OPTIONS: { name: TcIconName; label: string }[] = [
  { name: 'home', label: 'Beranda' },
  { name: 'briefcase', label: 'Proker' },
  { name: 'users', label: 'Anggota' },
  { name: 'cake', label: 'Ulang Tahun' },
  { name: 'calendar', label: 'Kalender' },
  { name: 'mail', label: 'Surat' },
  { name: 'checkSquare', label: 'Presensi' },
  { name: 'network', label: 'Struktur' },
  { name: 'fileText', label: 'Notulensi' },
  { name: 'archive', label: 'Arsip' },
  { name: 'folder', label: 'Folder' },
  { name: 'table', label: 'Tabel' },
  { name: 'link', label: 'Tautan' },
  { name: 'sparkles', label: 'Sorotan' },
  { name: 'star', label: 'Bintang' },
];

export function TcIcon({ name, className = 'w-4 h-4' }: { name: TcIconName; className?: string }) {
  switch (name) {
    case 'home':
      return <Home className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'cake':
      return <Cake className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'mail':
      return <Mail className={className} />;
    case 'checkSquare':
      return <CheckSquare className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'fileText':
      return <FileText className={className} />;
    case 'archive':
      return <Archive className={className} />;
    case 'folder':
      return <Folder className={className} />;
    case 'table':
      return <Table2 className={className} />;
    case 'link':
      return <Link2 className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'star':
      return <Star className={className} />;
    default:
      return <Folder className={className} />;
  }
}
