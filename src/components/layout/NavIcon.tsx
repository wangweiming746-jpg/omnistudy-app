import {
  AlertTriangle,
  BookMarked,
  CheckSquare,
  Clock,
  FileText,
  Home,
  Layers,
  Lightbulb,
} from 'lucide-react';
import type { ModuleId } from '../../types';

interface NavIconProps {
  id: ModuleId;
  className?: string;
}

export function NavIcon({ id, className = 'w-5 h-5' }: NavIconProps) {
  switch (id) {
    case 'dashboard':
      return <Home className={className} strokeWidth={1.8} />;
    case 'vocab':
      return <BookMarked className={className} strokeWidth={1.8} />;
    case 'pomodoro':
      return <Clock className={className} strokeWidth={1.8} />;
    case 'flashcards':
      return <Layers className={className} strokeWidth={1.8} />;
    case 'cornell':
      return <FileText className={className} strokeWidth={1.8} />;
    case 'feynman':
      return <Lightbulb className={className} strokeWidth={1.8} />;
    case 'tasks':
      return <CheckSquare className={className} strokeWidth={1.8} />;
    case 'errors':
      return <AlertTriangle className={className} strokeWidth={1.8} />;
  }
}
