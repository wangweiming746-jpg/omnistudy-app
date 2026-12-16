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
  resetStudyStatsPreservingVocab,
  seedDatabaseIfEmpty,
} from './db';
import {
  useAmbientNoise,
  useAiSettings,
  useBackupReminder,
  usePomodoroTimer,
  useTheme,
} from './hooks';
import { DashboardPage } from './pages/DashboardPage';
import { ErrorLogsPage } from './pages/ErrorLogsPage';
import { MemoryHubPage } from './pages/MemoryHubPage';
import { PomodoroPage } from './pages/PomodoroPage';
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
  const backupReminder = useBackupReminder();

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
  const todayFocusMins = todayLogs.reduce(
    (sum, l) => sum + (l.durationMinutes ?? l.minutes),
    0
  );

  const handleExportBackup = async () => {
    try {
      await exportBackupJSON();
      backupReminder.markBackedUp();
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
    setAiSettingsOpen(false);
    showConfirm(
      '重置學習統計與舊示範資料',
      '這將會清空專注紀錄、學習活動紀錄、待辦與自訂問答卡，讓儀表板歸零重新累計，並完整保留您的所有「單字本」與單字紀錄。確定要繼續嗎？',
      () => {
        void (async () => {
          await resetStudyStatsPreservingVocab();
          showToast('已重置學習統計，並完整保留您的單字本資料', 'info');
        })();
      }
    );
  };

  const renderActivePage = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={setActiveModule}
            showBackupBanner={backupReminder.showBanner}
            daysSinceBackup={backupReminder.daysSinceBackup}
            onExportBackup={() => void handleExportBackup()}
            onDismissBackupBanner={backupReminder.dismissTemporarily}
            onNotify={showToast}
          />
        );
      case 'memory':
        return (
          <MemoryHubPage
            aiSettings={aiSettings.settings}
            onChangeVoiceGender={aiSettings.setVoiceGender}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            onNotify={showToast}
            onConfirm={showConfirm}
          />
        );
      case 'pomodoro':
        return <PomodoroPage timer={timer} noise={noise} onNotify={showToast} />;
      case 'errors':
        return <ErrorLogsPage aiSettings={aiSettings.settings} onNotify={showToast} />;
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
        backupOverdue={backupReminder.isOverdue}
        daysSinceBackup={backupReminder.daysSinceBackup}
        onChangeMode={aiSettings.setMode}
        onChangePin={aiSettings.setPin}
        onChangeVoiceGender={aiSettings.setVoiceGender}
        onExportBackup={() => void handleExportBackup()}
        onRequestResetStats={handleRequestReset}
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
