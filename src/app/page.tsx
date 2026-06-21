'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { loadData, saveData, exportJSON, importJSON } from '@/lib/localStore';

// ------- Types -------

interface Item {
  id: number;
  title: string;
  target?: string;
  progress: string;
  status: 'active' | 'done' | 'paused';
  notes: string[];
}

interface Area {
  label: string;
  goal?: string;
  items: Item[];
}

interface TrackerData {
  areas: Record<string, Area>;
}

// ------- Config -------

type AreaKey = 'haozhe' | 'health' | 'career';

const CFG: Record<AreaKey, { color: string; icon: string }> = {
  haozhe: { color: '#3b82f6', icon: '📚' },
  health: { color: '#10b981', icon: '💚' },
  career: { color: '#f59e0b', icon: '💼' },
};

const KEYS: AreaKey[] = ['haozhe', 'health', 'career'];

const STATUS_ICON: Record<string, string> = {
  active: '🔄',
  done: '✅',
  paused: '⏸️',
};

// ------- Page -------

export default function Home() {
  const [data, setData] = useState<TrackerData>({ areas: {} });
  const [tab, setTab] = useState<AreaKey>('haozhe');
  const [edit, setEdit] = useState<{ item?: Item } | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toast_ = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const sync = useCallback(() => {
    setData(loadData());
    setLoading(false);
  }, []);

  useEffect(() => { sync(); }, [sync]);

  const updateItem = (area: AreaKey, id: number, updates: Partial<Item>) => {
    const d = loadData();
    const item = d.areas[area]?.items?.find((i) => i.id === id);
    if (item) Object.assign(item, updates);
    saveData(d);
    setData(d);
    setEdit(null);
    toast_('已更新');
  };

  const addItem = (area: AreaKey, title: string, target?: string) => {
    if (!title.trim()) return;
    const d = loadData();
    const items = d.areas[area].items;
    const newId = Math.max(0, ...items.map((i) => i.id)) + 1;
    items.push({ id: newId, title, target, progress: '新添加', status: 'active', notes: [] });
    saveData(d);
    setData(d);
    setEdit(null);
    toast_('已添加');
  };

  const deleteItem = (area: AreaKey, id: number) => {
    if (!confirm('确定删除？')) return;
    const d = loadData();
    const items = d.areas[area].items;
    const idx = items.findIndex((i) => i.id === id);
    if (idx !== -1) items.splice(idx, 1);
    saveData(d);
    setData(d);
    setEdit(null);
    toast_('已删除');
  };

  const handleExport = () => {
    const json = exportJSON(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feige-tracker-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast_('已导出');
  };

  const handleImport = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = importJSON(reader.result as string);
        setData(d);
        toast_('已导入');
      } catch {
        toast_('JSON 格式错误');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ------- Render -------

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  const area = data.areas[tab];
  if (!area) return null;

  const { color, icon } = CFG[tab];
  const total = area.items.length;
  const done = area.items.filter((i) => i.status === 'done').length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const sorted = [...area.items].sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0));

  return (
    <div className="min-h-screen bg-gray-50 pb-24 md:pb-6">
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".json" className="hidden" />

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-5 py-2.5 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-gray-900">飞哥·生命罗盘</h1>
            <p className="mt-0.5 text-xs text-gray-400">
              {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
            </p>
          </div>
          <div className="flex gap-1">
            <a href="/wc2026" className="rounded-full px-3 py-1.5 text-xs font-medium text-green-600 bg-green-50 transition-colors hover:bg-green-100">
              ⚽ 世界杯
            </a>
            <button onClick={handleExport} className="rounded-full px-3 py-1.5 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100" title="导出 JSON">
              导出
            </button>
            <button onClick={handleImport} className="rounded-full px-3 py-1.5 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100" title="导入 JSON">
              导入
            </button>
          </div>
        </div>

        {/* Desktop tabs */}
        <div className="mx-auto hidden max-w-5xl gap-1 px-4 pb-0 md:flex">
          {KEYS.map((k) => {
            const a = data.areas[k];
            const d = a?.items.filter((i) => i.status === 'done').length ?? 0;
            const t = a?.items.length ?? 0;
            const active = tab === k;
            return (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`flex-1 rounded-t-xl px-4 py-3 text-sm font-medium transition-all ${
                  active ? 'border-x border-t border-gray-100 bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:bg-white/50 hover:text-gray-700'
                }`}
              >
                {CFG[k].icon} {a?.label} <span className="ml-2 text-xs text-gray-400">{d}/{t}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Progress card */}
      <div className="mx-auto max-w-5xl px-4 pt-4 md:pt-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">{icon}</span>
              <span className="font-semibold text-gray-900">{area.label}</span>
            </div>
            <span className="font-mono text-sm text-gray-500">{done}/{total} · {pct}%</span>
          </div>
          {area.goal && <p className="mb-3 text-sm text-gray-500">{area.goal}</p>}
          <div className="h-2 w-full rounded-full bg-gray-100">
            <div className="h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="mx-auto max-w-5xl space-y-2 px-4 pt-4">
        {sorted.map((item) => (
          <button
            key={item.id}
            onClick={() => setEdit({ item })}
            className={`w-full rounded-xl border border-gray-100 bg-white p-4 text-left shadow-sm transition-all hover:border-gray-200 hover:shadow-md ${
              item.status === 'done' ? 'opacity-50' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="flex-shrink-0 text-lg">{STATUS_ICON[item.status]}</span>
              <div className="min-w-0 flex-1">
                <div className={`font-medium text-gray-900 ${item.status === 'done' ? 'line-through' : ''}`}>{item.title}</div>
                <div className="mt-1 flex items-center gap-2">
                  {item.target && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">{item.target}</span>}
                  <span className="text-xs text-gray-400">{item.progress}</span>
                </div>
              </div>
              <svg className="h-4 w-4 flex-shrink-0 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
            {item.notes.length > 0 && (
              <div className="mt-2 space-y-0.5 pl-9">
                {item.notes.map((n, i) => (
                  <p key={i} className="text-xs text-gray-400">{n}</p>
                ))}
              </div>
            )}
          </button>
        ))}
        {sorted.length === 0 && (
          <div className="py-12 text-center text-sm text-gray-400">暂无事项，点击右下角 + 添加</div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={() => setEdit({})}
        className="fixed bottom-24 right-6 z-20 flex h-14 w-14 items-center justify-center rounded-full text-2xl text-white shadow-lg transition-transform hover:scale-110 active:scale-95 md:bottom-8"
        style={{ backgroundColor: color }}
      >
        +
      </button>

      {/* Mobile tabs */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-100 bg-white/90 backdrop-blur-md md:hidden">
        <div className="flex">
          {KEYS.map((k) => {
            const a = data.areas[k];
            const d = a?.items.filter((i) => i.status === 'done').length ?? 0;
            const t = a?.items.length ?? 0;
            const active = tab === k;
            const c = CFG[k];
            return (
              <button key={k} onClick={() => setTab(k)} className="relative flex flex-1 flex-col items-center gap-0.5 py-3">
                <span className="text-lg">{c.icon}</span>
                <span className={`text-[10px] font-medium ${active ? 'text-gray-900' : 'text-gray-400'}`}>
                  {a?.label?.slice(0, 2)}
                </span>
                <div className={`mt-0.5 h-0.5 w-8 rounded-full ${active ? '' : 'bg-transparent'}`} style={{ backgroundColor: active ? c.color : undefined }} />
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit drawer */}
      {edit !== null && (
        <EditPanel
          item={edit.item}
          onSave={(updates) => {
            if (edit.item) updateItem(tab, edit.item.id, updates);
          }}
          onAdd={(title, target) => addItem(tab, title, target)}
          onDelete={(id) => deleteItem(tab, id)}
          onDone={(id) => {
            if (edit.item) {
              const s = edit.item.status;
              updateItem(tab, id, s === 'done' ? { status: 'active' } : { status: 'done', progress: '已完成' });
            }
          }}
          onPause={(id) => {
            if (edit.item) {
              const s = edit.item.status;
              updateItem(tab, id, s === 'paused' ? { status: 'active' } : { status: 'paused' });
            }
          }}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

// ------- Edit Panel -------

function EditPanel({
  item,
  onSave,
  onAdd,
  onDelete,
  onDone,
  onPause,
  onClose,
}: {
  item?: Item;
  onSave: (u: Partial<Item>) => void;
  onAdd: (t: string, g?: string) => void;
  onDelete: (id: number) => void;
  onDone: (id: number) => void;
  onPause: (id: number) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(item?.title || '');
  const [target, setTarget] = useState(item?.target || '');
  const [progress, setProgress] = useState(item?.progress || '');
  const [note, setNote] = useState('');
  const isNew = !item;

  const handleSave = () => {
    if (isNew) {
      onAdd(title, target || undefined);
    } else {
      const updates: Partial<Item> = { title, target: target || undefined, progress };
      if (note.trim()) {
        const ts = new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
        updates.notes = [...(item.notes || []), `[${ts}] ${note.trim()}`];
      }
      onSave(updates);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-50 w-full animate-slide-up rounded-t-2xl bg-white shadow-2xl md:max-w-md md:rounded-2xl">
        <div className="sticky top-0 flex justify-center rounded-t-2xl bg-white pb-2 pt-3 md:hidden">
          <div className="h-1 w-10 rounded-full bg-gray-300" />
        </div>
        <div className="max-h-[80vh] overflow-y-auto px-5 pb-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">{isNew ? '添加事项' : '编辑事项'}</h3>
            <button onClick={onClose} className="rounded-full p-1 hover:bg-gray-100">
              <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">标题</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm transition-all focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                placeholder="输入事项..." autoFocus />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">目标</label>
              <input value={target} onChange={(e) => setTarget(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm transition-all focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                placeholder="如：690分、+34分..." />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">进度</label>
              <input value={progress} onChange={(e) => setProgress(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm transition-all focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                placeholder="如：第二轮复习中..." />
            </div>
            {!isNew && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">追加备注</label>
                <input value={note} onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm transition-all focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  placeholder="记录进展..." />
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={handleSave}
              className="flex-1 rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-600">
              {isNew ? '添加' : '保存'}
            </button>
            {!isNew && (
              <>
                <button onClick={() => onDone(item!.id)}
                  className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-medium text-green-700 transition-all hover:bg-green-100">
                  {item?.status === 'done' ? '恢复' : '完成'}
                </button>
                <button onClick={() => onPause(item!.id)}
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-700 transition-all hover:bg-amber-100">
                  {item?.status === 'paused' ? '恢复' : '暂停'}
                </button>
                <button onClick={() => onDelete(item!.id)}
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 transition-all hover:bg-red-100">
                  删除
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
