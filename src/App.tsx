import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AiSettingsModal } from './components/common/AiSettingsModal';
import { BackupModal } from './components/common/BackupModal';
import { ConfirmModal } from './components/common/ConfirmModal';
import { ToastContainer } from './components/common/ToastContainer';
import { AppShell } from './components/layout/AppShell';
import {
  db,
  exportBackupJSON,
  getTodayStr,
  importBackupJSON,
  resetToSampleData,
  seedDatabaseIfEmpty,
} from './db';
import { useAiSettings, useAmbientNoise, usePomodoroTimer, useTheme } from './hooks';
import { CornellNotesPage } from './pages/CornellNotesPage';
import { DashboardPage } from './pages/DashboardPage';
import { ErrorLogsPage } from './pages/ErrorLogsPage';
import { FeynmanPage } from './pages/FeynmanPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { PomodoroPage } from './pages/PomodoroPage';
import { TasksPage } from './pages/TasksPage';
import { VocabPage } from './pages/VocabPage';
import type { ModuleId, ToastItem, ToastType } from './types';

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  onConfirm: (() => void) | null;
}

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [backupOpen, setBackupOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  const { theme, setTheme, toggleTheme } = useTheme();
  const aiSettings = useAiSettings();

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const showConfirm = useCallback((title: string, message: string, action: () => void) => {
    setConfirmState({
      open: true,
      title,
      message,
      onConfirm: action,
    });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState({ open: false, title: '', message: '', onConfirm: null });
  }, []);

  useEffect(() => {
    void seedDatabaseIfEmpty().catch(() => {
      showToast('初始化本機資料庫時發生錯誤', 'error');
    });
  }, [showToast]);

  const timer = usePomodoroTimer(showToast);
  const noise = useAmbientNoise(showToast);

  const today = getTodayStr(0);
  const todayLogs = useLiveQuery(
    () => db.focusLogs.where('date').equals(today).toArray(),
    [today],
    []
  );
  const todayFocusMins = todayLogs.reduce((sum, l) => sum + l.minutes, 0);

  const handleExportBackup = async () => {
    try {
      await exportBackupJSON();
      showToast('已匯出 JSON 備份檔案');
    } catch {
      showToast('匯出備份失敗', 'error');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const importedTheme = await importBackupJSON(text);
      if (importedTheme) {
        setTheme(importedTheme);
      }
      setBackupOpen(false);
      showToast('資料還原成功！');
    } catch {
      showToast('匯入失敗：無效的備份檔案格式', 'error');
    }
  };

  const handleRequestReset = () => {
    setBackupOpen(false);
    showConfirm(
      '重設範例資料',
      '這將會清除您目前的個人紀錄，並還原為系統預設的繁體中文範例資料。確定要繼續嗎？',
      () => {
        void (async () => {
          await resetToSampleData();
          showToast('已重設為預設範例資料', 'info');
        })();
      }
    );
  };

  const renderActivePage = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveModule} />;
      case 'vocab':
        return (
          <VocabPage
            aiSettings={aiSettings.settings}
            onChangeVoiceGender={aiSettings.setVoiceGender}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            onNotify={showToast}
            onConfirm={showConfirm}
          />
        );
      case 'pomodoro':
        return <PomodoroPage timer={timer} noise={noise} />;
      case 'flashcards':
        return <FlashcardsPage onNotify={showToast} onConfirm={showConfirm} />;
      case 'cornell':
        return <CornellNotesPage onNotify={showToast} onConfirm={showConfirm} />;
      case 'feynman':
        return <FeynmanPage onNotify={showToast} />;
      case 'tasks':
        return <TasksPage onNotify={showToast} />;
      case 'errors':
        return <ErrorLogsPage onNotify={showToast} />;
    }
  };

  return (
    <>
      <AppShell
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenSettings={() => setAiSettingsOpen(true)}
        todayFocusMins={todayFocusMins}
      >
        {renderActivePage()}
      </AppShell>

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onExport={() => void handleExportBackup()}
        onImportFile={(file) => void handleImportFile(file)}
        onRequestReset={handleRequestReset}
      />

      <AiSettingsModal
        open={aiSettingsOpen}
        settings={aiSettings.settings}
        onChangeMode={aiSettings.setMode}
        onChangePin={aiSettings.setPin}
        onChangeVoiceGender={aiSettings.setVoiceGender}
        onClose={() => setAiSettingsOpen(false)}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onCancel={closeConfirm}
        onConfirm={() => {
          confirmState.onConfirm?.();
          closeConfirm();
        }}
      />

      <ToastContainer toasts={toasts} />
    </>
  );
}

export default App;
