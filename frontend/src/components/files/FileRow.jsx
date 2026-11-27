import React, { useState } from 'react';
import {
  MoreVertical,
  Download,
  Share2,
  Edit2,
  MoveRight,
  Trash2,
  Star,
  Eye,
  Folder
} from 'lucide-react';
import { formatBytes, formatDate, getFileIcon } from '../../utils/formatters';
import { filesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export const FileRow = ({
  item,
  type = 'file', // 'file' or 'folder'
  onNavigate,
  onPreview,
  onShare,
  onRename,
  onMove,
  onDelete,
  onStarToggled
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isStarred, setIsStarred] = useState(item.is_starred || false);
  const { success, error } = useToast();

  const handleRowClick = () => {
    if (type === 'folder') {
      onNavigate(item.id);
    } else {
      onPreview(item);
    }
  };

  const handleToggleStar = async (e) => {
    e.stopPropagation();
    if (type === 'folder') return;
    const newStatus = !isStarred;
    setIsStarred(newStatus);
    try {
      await filesApi.toggleStar(item.id, newStatus);
      if (onStarToggled) onStarToggled(item.id, newStatus);
    } catch (err) {
      setIsStarred(!newStatus);
      error('Failed to update star');
    }
  };

  const handleDownload = async (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    try {
      const res = await filesApi.getDownloadUrl(item.id);
      const link = document.createElement('a');
      link.href = res.data.download_url;
      link.download = item.original_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      success(`Downloading ${item.original_name}`);
    } catch (err) {
      error('Download failed');
    }
  };

  const name = type === 'folder' ? item.name : item.original_name;

  return (
    <div
      onClick={handleRowClick}
      className="group flex items-center justify-between p-3.5 hover:bg-slate-50/80 rounded-xl transition-colors cursor-pointer select-none border-b border-slate-100 last:border-b-0"
    >
      {/* File/Folder Name and Icon */}
      <div className="flex items-center space-x-3.5 min-w-0 flex-1">
        <div className="shrink-0">
          {type === 'folder' ? (
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
              <Folder className="w-4 h-4 text-amber-500 fill-amber-500/20" />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
              {getFileIcon(item.file_extension, 'w-4 h-4')}
            </div>
          )}
        </div>

        <span className="text-sm font-semibold text-slate-800 truncate" title={name}>
          {name}
        </span>
      </div>

      {/* Date */}
      <div className="hidden sm:block text-xs text-slate-400 w-32 shrink-0">
        {formatDate(item.created_at)}
      </div>

      {/* Size / Item Count */}
      <div className="text-xs text-slate-500 font-medium w-24 text-right shrink-0">
        {type === 'folder'
          ? item.item_count !== undefined ? `${item.item_count} items` : '—'
          : formatBytes(item.file_size)}
      </div>

      {/* Actions */}
      <div className="flex items-center space-x-1 pl-4 shrink-0" onClick={(e) => e.stopPropagation()}>
        {type === 'file' && (
          <button
            onClick={handleToggleStar}
            className={`p-1.5 rounded-lg transition-colors ${
              isStarred
                ? 'text-amber-400 hover:text-amber-500'
                : 'text-slate-300 hover:text-amber-400 opacity-0 group-hover:opacity-100'
            }`}
          >
            <Star className={`w-4 h-4 ${isStarred ? 'fill-amber-400' : ''}`} />
          </button>
        )}

        <div className="relative">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-8 z-30 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-xs divide-y divide-slate-100 animate-fade-in">
                <div className="py-1">
                  {type === 'file' ? (
                    <>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          onPreview(item);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Preview</span>
                      </button>
                      <button
                        onClick={handleDownload}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-500" />
                        <span>Download</span>
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          onShare(item);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5 text-purple-500" />
                        <span>Share</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate(item.id);
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Folder className="w-3.5 h-3.5 text-amber-500" />
                      <span>Open Folder</span>
                    </button>
                  )}
                </div>

                <div className="py-1">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onRename(item, type);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Rename</span>
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onMove(item, type);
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
                      onDelete(item, type);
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
    </div>
  );
};
