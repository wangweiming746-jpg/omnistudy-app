import { AlertTriangle, BookMarked, Clock, Home } from 'lucide-react';
import type { ModuleId } from '../../types';

interface NavIconProps {
  id: ModuleId;
  className?: string;
}

export function NavIcon({ id, className = 'w-5 h-5' }: NavIconProps) {
  switch (id) {
    case 'dashboard':
      return <Home className={className} strokeWidth={1.8} />;
    case 'memory':
      return <BookMarked className={className} strokeWidth={1.8} />;
    case 'pomodoro':
      return <Clock className={className} strokeWidth={1.8} />;
    case 'errors':
      return <AlertTriangle className={className} strokeWidth={1.8} />;
  }
}
