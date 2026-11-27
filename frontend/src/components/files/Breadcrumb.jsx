import React from 'react';
import { ChevronRight, HardDrive, Folder } from 'lucide-react';

export const Breadcrumb = ({ items, onSelect }) => {
  return (
    <nav className="flex items-center space-x-1.5 text-xs text-slate-500 overflow-x-auto py-1">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={item.id ?? 'root'}>
            {index > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
            <button
              onClick={() => onSelect(item.id)}
              disabled={isLast}
              className={`flex items-center space-x-1 px-2 py-1 rounded-lg transition-colors whitespace-nowrap ${
                isLast
                  ? 'font-bold text-slate-900 bg-slate-100 cursor-default'
                  : 'hover:text-slate-800 hover:bg-slate-100 text-slate-500 font-medium'
              }`}
            >
              {index === 0 ? (
                <HardDrive className="w-3.5 h-3.5 text-indigo-500 mr-1" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-amber-500 mr-1" />
              )}
              <span>{item.name}</span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
};
