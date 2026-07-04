import * as React from 'react';
import { Loader2, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from './badge';

interface KanbanColumn {
  id: string;
  title: string;
  items: any[];
}

interface KanbanBoardProps {
  columns: KanbanColumn[];
  onDragEnd: (itemId: string, newStatus: string) => void;
  renderCard: (item: any) => React.ReactNode;
  isLoading?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  ouvert: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400',
  assigné: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400',
  'en cours': 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400',
  résolu: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400',
  fermé: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/30 dark:text-gray-400',
};

export function KanbanBoard({
  columns,
  onDragEnd,
  renderCard,
  isLoading = false,
}: KanbanBoardProps) {
  const [dragOverCol, setDragOverCol] = React.useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = React.useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, itemId: string, colId: string) => {
    setDraggedItemId(itemId);
    e.dataTransfer.setData('text/plain', JSON.stringify({ itemId, colId }));
    e.dataTransfer.effectAllowed = 'move';
    (e.currentTarget as HTMLElement).classList.add('opacity-50');
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).classList.remove('opacity-50');
    setDraggedItemId(null);
    setDragOverCol(null);
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverCol(colId);
  };

  const handleDragLeave = () => {
    setDragOverCol(null);
  };

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    setDragOverCol(null);
    setDraggedItemId(null);

    try {
      const data = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (data.colId !== targetColId) {
        onDragEnd(data.itemId, targetColId);
      }
    } catch {
      // ignore
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {columns.map((column) => {
        const colKey = column.id.toLowerCase();
        const statusClass = STATUS_COLORS[colKey] || '';

        return (
          <div
            key={column.id}
            className="flex-shrink-0 w-72"
          >
            <div className="flex items-center gap-2 mb-3 px-1">
              <Badge variant="outline" className={cn('px-3 py-1 text-xs font-semibold', statusClass)}>
                {column.title}
              </Badge>
              <span className="text-xs text-muted-foreground font-medium tabular-nums">
                {column.items.length}
              </span>
            </div>

            <div
              onDragOver={(e) => handleDragOver(e, column.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, column.id)}
              className={cn(
                'flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 min-h-[200px] transition-colors',
                dragOverCol === column.id && 'border-primary bg-primary/5',
              )}
            >
              {column.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-xs text-muted-foreground">
                  <p>Aucun élément</p>
                </div>
              ) : (
                column.items.map((item) => {
                  const itemId = item.id || item._id;
                  return (
                    <div
                      key={itemId}
                      draggable
                      onDragStart={(e) => handleDragStart(e, itemId, column.id)}
                      onDragEnd={handleDragEnd}
                      className={cn(
                        'relative rounded-lg border bg-card p-3 shadow-sm transition-shadow hover:shadow-md cursor-grab active:cursor-grabbing',
                        draggedItemId === itemId && 'opacity-50',
                      )}
                    >
                      <div className="absolute left-0 top-0 bottom-0 flex items-center px-1 text-muted-foreground/30 hover:text-muted-foreground/60">
                        <GripVertical className="h-4 w-4" />
                      </div>
                      <div className="pl-4">{renderCard(item)}</div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
