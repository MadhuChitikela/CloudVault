import React, { useState } from 'react';
import { Folder, MoreVertical, Edit2, MoveRight, Trash2 } from 'lucide-react';

export const FolderCard = ({ folder, onNavigate, onRename, onMove, onDelete }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      onClick={() => onNavigate(folder.id)}
      className="group relative bg-white border border-slate-200/90 rounded-2xl p-4 hover:shadow-md hover:border-amber-300 transition-all duration-200 cursor-pointer select-none flex items-center justify-between"
    >
      <div className="flex items-center space-x-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <Folder className="w-5 h-5 text-amber-500 fill-amber-500/20" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800 truncate" title={folder.name}>
            {folder.name}
          </p>
          <p className="text-[11px] text-slate-400">
            {folder.item_count !== undefined ? `${folder.item_count} items` : 'Folder'}
          </p>
        </div>
      </div>

      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-8 z-30 w-40 bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-xs divide-y divide-slate-100 animate-fade-in">
              <div className="py-1">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onRename(folder, 'folder');
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Rename</span>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onMove(folder, 'folder');
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <MoveRight className="w-3.5 h-3.5 text-slate-500" />
                  <span>Move</span>
                </button>
              </div>
              <div className="py-1">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(folder, 'folder');
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Move to Trash</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
