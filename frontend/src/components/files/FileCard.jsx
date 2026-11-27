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
  FileCheck
} from 'lucide-react';
import { formatBytes, formatDate, getFileIcon } from '../../utils/formatters';
import { filesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export const FileCard = ({ file, onPreview, onShare, onRename, onMove, onDelete, onStarToggled }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isStarred, setIsStarred] = useState(file.is_starred);
  const { success, error } = useToast();

  const handleToggleStar = async (e) => {
    e.stopPropagation();
    const newStatus = !isStarred;
    setIsStarred(newStatus);
    try {
      await filesApi.toggleStar(file.id, newStatus);
      if (onStarToggled) onStarToggled(file.id, newStatus);
    } catch (err) {
      setIsStarred(!newStatus);
      error('Failed to update star');
    }
  };

  const handleDownload = async (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    try {
      const res = await filesApi.getDownloadUrl(file.id);
      const link = document.createElement('a');
      link.href = res.data.download_url;
      link.download = file.original_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      success(`Downloading ${file.original_name}`);
    } catch (err) {
      error('Download failed');
    }
  };

  return (
    <div
      onClick={() => onPreview(file)}
      className="group relative bg-white border border-slate-200/90 rounded-2xl p-4 hover:shadow-md hover:border-indigo-300 transition-all duration-200 cursor-pointer flex flex-col justify-between select-none"
    >
      {/* Top Bar: Icon, Star, More Menu */}
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          {getFileIcon(file.file_extension, 'w-5 h-5')}
        </div>

        <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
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

          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-8 z-30 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-xs divide-y divide-slate-100 animate-fade-in">
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onPreview(file);
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Preview File</span>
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
                        onShare(file);
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5 text-purple-500" />
                      <span>Share</span>
                    </button>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onRename(file, 'file');
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Rename</span>
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onMove(file, 'file');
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
                        onDelete(file, 'file');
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

      {/* File Details */}
      <div>
        <p className="text-sm font-semibold text-slate-800 truncate mb-1" title={file.original_name}>
          {file.original_name}
        </p>
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>{formatBytes(file.file_size)}</span>
          <span>{formatDate(file.created_at)}</span>
        </div>
      </div>
    </div>
  );
};
