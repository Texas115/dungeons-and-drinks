export interface TabItem {
  id: string;
  label: string;
  unread?: boolean;
}

interface PestanasProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
}

export function Pestanas({ tabs, activeId, onChange }: PestanasProps) {
  return (
    <div
      role="tablist"
      className="flex border-b border-[rgba(42,30,20,0.25)] bg-[var(--pergamino-2)]"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={[
              'relative flex-1 min-h-[42px] px-3 py-2 font-ui text-sm font-semibold transition-colors cursor-pointer',
              active
                ? 'bg-[var(--pergamino)] text-[var(--tinta)] border-b-2 border-[var(--tinta)]'
                : 'text-[var(--tinta-suave)] hover:text-[var(--tinta)]',
            ].join(' ')}
          >
            <span>{tab.label}</span>
            {tab.unread && !active && (
              <span
                aria-label="Novedades"
                className="ml-1.5 inline-block w-2 h-2 rounded-full bg-[var(--sello)] align-middle"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
