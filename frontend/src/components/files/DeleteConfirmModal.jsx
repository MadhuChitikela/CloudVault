import React, { useState } from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';
import { filesApi, foldersApi, recycleBinApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

export const DeleteConfirmModal = ({
  item,
  itemType, // 'file', 'folder', or 'recycle_empty'
  isPermanent = false,
  isOpen,
  onClose,
  onDeleted
}) => {
  const [loading, setLoading] = useState(false);
  const { success, error } = useToast();
  const { refreshUser } = useAuth();

  if (!isOpen) return null;

  const itemName = itemType === 'folder' ? item?.name : item?.original_name;

  const handleDelete = async () => {
    setLoading(true);
    try {
      if (itemType === 'recycle_empty') {
        await recycleBinApi.empty();
        success('Recycle Bin emptied completely!');
      } else if (isPermanent) {
        if (itemType === 'folder') {
          await recycleBinApi.permanentDeleteFolder(item.id);
        } else {
          await recycleBinApi.permanentDeleteFile(item.id);
        }
        success(`Permanently deleted from AWS S3 storage`);
      } else {
        // Soft delete
        if (itemType === 'folder') {
          await foldersApi.deleteFolder(item.id);
        } else {
          await filesApi.deleteFile(item.id);
        }
        success(`Moved "${itemName}" to Recycle Bin`);
      }

      await refreshUser();
      onClose();
      if (onDeleted) onDeleted();
    } catch (err) {
      console.error('Delete failed:', err);
      error(err.response?.data?.detail || 'Failed to delete item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
        <div className="p-6 text-center">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
              isPermanent ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
            }`}
          >
            {isPermanent ? <AlertTriangle className="w-6 h-6" /> : <Trash2 className="w-6 h-6" />}
          </div>

          <h3 className="text-base font-bold text-slate-900 mb-1">
            {itemType === 'recycle_empty'
              ? 'Empty Recycle Bin?'
              : isPermanent
              ? `Permanently Delete ${itemType === 'folder' ? 'Folder' : 'File'}?`
              : `Move to Recycle Bin?`}
          </h3>

          <p className="text-xs text-slate-500 mb-6 leading-relaxed">
            {itemType === 'recycle_empty' ? (
              'This will permanently delete all files in the trash from AWS S3. This action cannot be undone.'
            ) : isPermanent ? (
              <>
                Are you sure you want to permanently delete <strong className="text-slate-800">"{itemName}"</strong>? All S3 objects and database metadata will be destroyed immediately.
              </>
            ) : (
              <>
                Move <strong className="text-slate-800">"{itemName}"</strong> to the Recycle Bin? You can restore it anytime or delete it permanently later.
              </>
            )}
          </p>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-2 px-3 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={loading}
              className={`flex-1 py-2 px-3 text-xs font-semibold text-white rounded-xl shadow-sm transition-colors ${
                isPermanent
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {loading ? 'Deleting...' : isPermanent ? 'Delete Forever' : 'Move to Trash'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
