import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Clock, Files, LayoutGrid, List } from 'lucide-react';
import { filesApi } from '../services/api';
import { FileCard } from '../components/files/FileCard';
import { FileRow } from '../components/files/FileRow';
import { useToast } from '../context/ToastContext';

export const RecentFiles = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');

  const {
    openPreview,
    openShare,
    openRename,
    openMove,
    openDelete,
    refreshKey,
    setCurrentFolderId
  } = useOutletContext();

  const { error } = useToast();

  useEffect(() => {
    setCurrentFolderId(null);
  }, []);

  useEffect(() => {
    const fetchRecent = async () => {
      setLoading(true);
      try {
        const res = await filesApi.listFiles({
          sort_by: 'date',
          sort_order: 'desc',
        });
        setFiles(res.data);
      } catch (err) {
        console.error('Failed to load recent files:', err);
        error('Failed to load recent files');
      } finally {
        setLoading(false);
      }
    };

    fetchRecent();
  }, [refreshKey]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
            <Clock className="w-6 h-6 text-indigo-600 mr-2" />
            Recent Files
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Chronological timeline of all your recent cloud uploads.
          </p>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/60 shadow-2xs">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'grid'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            title="Grid View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'list'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            title="List View"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-2">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-400">Loading recent files...</p>
        </div>
      ) : files.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
          <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h4 className="font-bold text-slate-800 text-sm mb-1">No recent files</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Files you upload will appear here in chronological order.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {files.map((file) => (
            <FileCard
              key={file.id}
              file={file}
              onPreview={openPreview}
              onShare={openShare}
              onRename={openRename}
              onMove={openMove}
              onDelete={openDelete}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            <span className="flex-1">Name</span>
            <span className="hidden sm:block w-32">Uploaded</span>
            <span className="w-24 text-right">Size</span>
            <span className="w-12 text-right">Actions</span>
          </div>
          {files.map((file) => (
            <FileRow
              key={file.id}
              item={file}
              type="file"
              onPreview={openPreview}
              onShare={openShare}
              onRename={openRename}
              onMove={openMove}
              onDelete={openDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};
