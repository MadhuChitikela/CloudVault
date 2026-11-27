import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Folder,
  Files,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { recycleBinApi } from '../services/api';
import { formatBytes, formatDate, getFileIcon } from '../utils/formatters';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export const RecycleBin = () => {
  const [data, setData] = useState({ files: [], folders: [], total_items: 0 });
  const [loading, setLoading] = useState(true);

  const { openDelete, refreshKey, triggerRefresh, setCurrentFolderId } = useOutletContext();
  const { success, error } = useToast();
  const { refreshUser } = useAuth();

  useEffect(() => {
    setCurrentFolderId(null);
  }, []);

  const loadRecycleBin = async () => {
    setLoading(true);
    try {
      const res = await recycleBinApi.list();
      setData(res.data);
    } catch (err) {
      console.error('Failed to load recycle bin:', err);
      error('Failed to load trash contents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecycleBin();
  }, [refreshKey]);

  const handleRestoreFile = async (fileId, fileName) => {
    try {
      await recycleBinApi.restoreFile(fileId);
      success(`Restored "${fileName}"`);
      await refreshUser();
      triggerRefresh();
    } catch (err) {
      console.error('Restore error:', err);
      error(err.response?.data?.detail || 'Failed to restore file');
    }
  };

  const handleRestoreFolder = async (folderId, folderName) => {
    try {
      await recycleBinApi.restoreFolder(folderId);
      success(`Restored folder "${folderName}" and contents`);
      await refreshUser();
      triggerRefresh();
    } catch (err) {
      console.error('Restore error:', err);
      error(err.response?.data?.detail || 'Failed to restore folder');
    }
  };

  const totalItems = (data.files?.length || 0) + (data.folders?.length || 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Title & Empty Bin Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
            <Trash2 className="w-6 h-6 text-rose-600 mr-2" />
            Recycle Bin
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Items in the trash can be restored back to your files or deleted permanently to free up AWS S3 storage.
          </p>
        </div>

        {totalItems > 0 && (
          <button
            onClick={() => openDelete(null, 'recycle_empty', true)}
            className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors shadow-2xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Empty Recycle Bin</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-2">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-400">Loading Recycle Bin...</p>
        </div>
      ) : totalItems === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center">
          <Trash2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h4 className="font-bold text-slate-800 text-sm mb-1">Recycle Bin is empty</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Deleted files and folders will reside here until permanently purged.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
          <div className="px-5 py-3 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            <span className="flex-1">Item Name</span>
            <span className="w-36 text-center">Deleted Date</span>
            <span className="w-24 text-right">Size</span>
            <span className="w-40 text-right">Actions</span>
          </div>

          {/* Deleted Folders */}
          {data.folders?.map((folder) => (
            <div key={`folder-${folder.id}`} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center space-x-3 flex-1 min-w-0 pr-4">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                  <Folder className="w-4 h-4 text-amber-500 fill-amber-500/20" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{folder.name}</p>
                  <p className="text-[11px] text-slate-400">Folder</p>
                </div>
              </div>

              <div className="w-36 text-center text-xs text-slate-400 shrink-0">
                {formatDate(folder.deleted_at || folder.updated_at)}
              </div>

              <div className="w-24 text-right text-xs text-slate-400 shrink-0">—</div>

              <div className="w-40 flex items-center justify-end space-x-2 shrink-0">
                <button
                  onClick={() => handleRestoreFolder(folder.id, folder.name)}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
                <button
                  onClick={() => openDelete(folder, 'folder', true)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete Permanently"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {/* Deleted Files */}
          {data.files?.map((file) => (
            <div key={`file-${file.id}`} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center space-x-3 flex-1 min-w-0 pr-4">
                <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                  {getFileIcon(file.file_extension, 'w-4 h-4')}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{file.original_name}</p>
                  <p className="text-[11px] text-slate-400">File</p>
                </div>
              </div>

              <div className="w-36 text-center text-xs text-slate-400 shrink-0">
                {formatDate(file.deleted_at || file.updated_at)}
              </div>

              <div className="w-24 text-right text-xs font-medium text-slate-600 shrink-0">
                {formatBytes(file.file_size)}
              </div>

              <div className="w-40 flex items-center justify-end space-x-2 shrink-0">
                <button
                  onClick={() => handleRestoreFile(file.id, file.original_name)}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
                <button
                  onClick={() => openDelete(file, 'file', true)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete Permanently"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
