import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTodayStr } from '../db';
import { SUBJECTS, type CornellNote, type ToastType } from '../types';

interface CornellNotesPageProps {
  onNotify: (message: string, type?: ToastType) => void;
  onConfirm: (title: string, message: string, action: () => void) => void;
}

export function CornellNotesPage({ onNotify, onConfirm }: CornellNotesPageProps) {
  const notes = useLiveQuery(() => db.notes.toArray(), [], []);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [draft, setDraft] = useState<CornellNote | null>(null);
  const [tagsText, setTagsText] = useState('');

  useEffect(() => {
    if (!selectedId && notes.length > 0) {
      setSelectedId(notes[0].id);
    }
  }, [selectedId, notes]);

  const activeNoteFromDb = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (activeNoteFromDb) {
      setDraft(activeNoteFromDb);
      setTagsText(activeNoteFromDb.tags.join(', '));
    } else {
      setDraft(null);
      setTagsText('');
    }
    // Sync editor draft only when switching selected note ID or external data reset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNoteFromDb?.id]);

  const allTags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))], [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      const matchSearch =
        !q || `${n.title}\n${n.content}\n${n.cues}`.toLowerCase().includes(q);
      const matchTag = !tagFilter || n.tags.includes(tagFilter);
      return matchSearch && matchTag;
    });
  }, [notes, search, tagFilter]);

  const handleCreateNote = async () => {
    const note: CornellNote = {
      id: `note_${Date.now()}`,
      title: '未命名康乃爾筆記',
      subject: SUBJECTS[0],
      tags: ['新筆記'],
      cues: '',
      content: '',
      summary: '',
      updatedAt: getTodayStr(0),
    };
    await db.notes.add(note);
    setSelectedId(note.id);
    setDraft(note);
    setTagsText(note.tags.join(', '));
  };

  const updateDraftField = <K extends keyof CornellNote>(field: K, value: CornellNote[K]) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: CornellNote = {
        ...prev,
        [field]: value,
        updatedAt: getTodayStr(0),
      };
      void db.notes.put(next);
      return next;
    });
  };

  const handleTagsChange = (raw: string) => {
    setTagsText(raw);
    const parsedTags = raw
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    updateDraftField('tags', parsedTags);
  };

  const handleDeleteNote = (id: string) => {
    onConfirm('刪除筆記', '確定要刪除這篇康乃爾筆記嗎？', () => {
      void (async () => {
        await db.notes.delete(id);
        if (selectedId === id) {
          const remaining = notes.filter((n) => n.id !== id);
          setSelectedId(remaining[0]?.id ?? null);
        }
        onNotify('已刪除筆記', 'info');
      })();
    });
  };

  const handleExportMarkdown = (note: CornellNote) => {
    const md = `# ${note.title}\n\n- **科目**：${note.subject}\n- **標籤**：${note.tags.join(', ')}\n- **更新日期**：${note.updatedAt}\n\n## 關鍵提問與詞彙 (Cue Column)\n${note.cues}\n\n## 詳細筆記 (Main Notes)\n${note.content}\n\n## 核心總結 (Summary)\n${note.summary}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(note.title || 'note').replace(/[\\/:*?"<>|]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已匯出 Markdown (.md) 檔案');
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 fade-in h-full">
      {/* Notes List Sidebar */}
      <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋筆記關鍵字..."
            className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={() => void handleCreateNote()}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shrink-0"
          >
            + 新增
          </button>
        </div>

        {/* Tag Filter */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTagFilter('')}
            className={`px-2 py-0.5 rounded-md text-[11px] ${
              !tagFilter
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
            }`}
          >
            全部
          </button>
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter(t)}
              className={`px-2 py-0.5 rounded-md text-[11px] ${
                tagFilter === t
                  ? 'bg-indigo-600 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
              }`}
            >
              #{t}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="space-y-1.5 overflow-y-auto max-h-[540px] pr-1">
          {filtered.map((n) => {
            const displayTitle = draft && draft.id === n.id ? draft.title : n.title;
            return (
              <div
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSelectedId(n.id);
                }}
                className={`p-3 rounded-xl cursor-pointer transition-colors border ${
                  selectedId === n.id
                    ? 'bg-indigo-50/70 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40'
                    : 'border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="font-medium text-sm truncate">{displayTitle || '未命名筆記'}</div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-1">
                  <span>{n.subject}</span>
                  <span>{n.updatedAt}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cornell Editor */}
      <div className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
        {draft ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <input
                value={draft.title}
                onChange={(e) => updateDraftField('title', e.target.value)}
                className="flex-1 text-lg font-bold bg-transparent focus:outline-none min-w-[200px]"
                placeholder="輸入筆記標題..."
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportMarkdown(draft)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium"
                >
                  匯出 .md
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNote(draft.id)}
                  className="px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-medium"
                >
                  刪除
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={draft.subject}
                onChange={(e) => updateDraftField('subject', e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                value={tagsText}
                onChange={(e) => handleTagsChange(e.target.value)}
                placeholder="標籤（以逗號分隔）"
                className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
              />
            </div>

            {/* Structured Cornell Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
              <div className="md:col-span-4 flex flex-col">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                  關鍵提問與詞彙 (Cue)
                </label>
                <textarea
                  value={draft.cues}
                  onChange={(e) => updateDraftField('cues', e.target.value)}
                  rows={12}
                  placeholder="記錄核心問題、關鍵字與線索..."
                  className="flex-1 w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/40 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div className="md:col-span-8 flex flex-col">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                  詳細筆記區 (Main Notes)
                </label>
                <textarea
                  value={draft.content}
                  onChange={(e) => updateDraftField('content', e.target.value)}
                  rows={12}
                  placeholder="記錄課堂重點、推導過程與範例..."
                  className="flex-1 w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>

            {/* Bottom Summary */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5 block">
                核心總結 (Summary)
              </label>
              <textarea
                value={draft.summary}
                onChange={(e) => updateDraftField('summary', e.target.value)}
                rows={3}
                placeholder="用 2-3 句話濃縮整篇筆記的核心精華..."
                className="w-full p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>
          </>
        ) : (
          <div className="py-20 text-center text-zinc-400 text-sm">
            請選擇一篇筆記或點擊左上角新增
          </div>
        )}
      </div>
    </div>
  );
}
