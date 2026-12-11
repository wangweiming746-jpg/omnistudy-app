import { useState, type ReactNode } from 'react';
import type { ModuleId, ThemeMode } from '../../types';
import { BottomNav } from './BottomNav';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenBackup: () => void;
  onOpenSettings: () => void;
  todayFocusMins: number;
  children: ReactNode;
}

export function AppShell({
  activeModule,
  onSelectModule,
  theme,
  onToggleTheme,
  onOpenBackup,
  onOpenSettings,
  todayFocusMins,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={onSelectModule}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        todayFocusMins={todayFocusMins}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          activeModule={activeModule}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenBackup={onOpenBackup}
          onOpenSettings={onOpenSettings}
        />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 pb-24 lg:pb-6">{children}</main>
      </div>

      <BottomNav activeModule={activeModule} onSelectModule={onSelectModule} />
    </div>
  );
}
