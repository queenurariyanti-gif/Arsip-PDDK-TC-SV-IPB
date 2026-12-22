import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical } from 'lucide-react';

export function moveArrayItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function reconcileOrder(defaultIds: string[], saved?: string[]): string[] {
  if (!Array.isArray(saved) || saved.length === 0) return defaultIds;
  const validSet = new Set(defaultIds);
  const kept = saved.filter((id) => validSet.has(id));
  const missing = defaultIds.filter((id) => !kept.includes(id));
  return [...kept, ...missing];
}

export function useDragReorder(onReorder: (fromId: string, toId: string) => void) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const getDragProps = (id: string, enabled = true) => {
    if (!enabled) return {};
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent) => {
        setDraggedId(id);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
      },
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (overId !== id) setOverId(id);
      },
      onDragLeave: () => {
        if (overId === id) setOverId(null);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        const sourceId = e.dataTransfer.getData('text/plain') || draggedId;
        setDraggedId(null);
        setOverId(null);
        if (sourceId && sourceId !== id) {
          onReorder(sourceId, id);
        }
      },
      onDragEnd: () => {
        setDraggedId(null);
        setOverId(null);
      },
    };
  };

  return { draggedId, overId, getDragProps };
}

export function SortableControlsBar({
  label,
  index,
  total,
  orientation = 'vertical',
  visible,
  onMove,
}: {
  label?: string;
  index: number;
  total: number;
  orientation?: 'vertical' | 'horizontal';
  visible: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  if (!visible) return null;
  const PrevIcon = orientation === 'horizontal' ? ArrowLeft : ArrowUp;
  const NextIcon = orientation === 'horizontal' ? ArrowRight : ArrowDown;

  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--c-secondary)]/12 border border-[var(--c-secondary)]/30 text-[11px] font-bold">
      <span className="inline-flex items-center gap-1 text-[var(--c-secondary)] min-w-0 truncate cursor-grab active:cursor-grabbing">
        <GripVertical className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{label || 'Geser / Pindah'}</span>
      </span>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          disabled={index <= 0}
          onClick={(e) => {
            e.stopPropagation();
            onMove(-1);
          }}
          className="p-1 rounded-lg bg-white/75 hover:bg-white border theme-border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          title={orientation === 'horizontal' ? 'Geser ke kiri' : 'Geser ke atas'}
          aria-label={orientation === 'horizontal' ? 'Geser ke kiri' : 'Geser ke atas'}
        >
          <PrevIcon className="w-3 h-3" />
        </button>
        <button
          type="button"
          disabled={index >= total - 1}
          onClick={(e) => {
            e.stopPropagation();
            onMove(1);
          }}
          className="p-1 rounded-lg bg-white/75 hover:bg-white border theme-border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          title={orientation === 'horizontal' ? 'Geser ke kanan' : 'Geser ke bawah'}
          aria-label={orientation === 'horizontal' ? 'Geser ke kanan' : 'Geser ke bawah'}
        >
          <NextIcon className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
