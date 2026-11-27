import React, { useState, useEffect } from 'react';
import { X, Folder, MoveRight, HardDrive, FolderOpen } from 'lucide-react';
import { filesApi, foldersApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export const MoveModal = ({ item, itemType, isOpen, onClose, onMoved }) => {
  const [folders, setFolders] = useState([]);
  const [selectedFolderId, setSelectedFolderId] = useState(null); // null means root
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { success, error } = useToast();

  useEffect(() => {
    if (!isOpen) return;

    const fetchTree = async () => {
      setLoading(true);
      try {
        const res = await foldersApi.getFolderTree();
        // If moving a folder, filter out itself
        let list = res.data;
        if (itemType === 'folder' && item) {
          list = list.filter((f) => f.id !== item.id);
        }
        setFolders(list);
      } catch (err) {
        console.error('Failed to load folder tree:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTree();
  }, [isOpen, item, itemType]);

  if (!isOpen || !item) return null;

  const handleMove = async () => {
    setSaving(true);
    try {
      if (itemType === 'folder') {
        await foldersApi.moveFolder(item.id, selectedFolderId);
      } else {
        await filesApi.moveFile(item.id, selectedFolderId);
      }
      success(`Moved item successfully!`);
      onClose();
      if (onMoved) onMoved();
    } catch (err) {
      console.error('Move failed:', err);
      error(err.response?.data?.detail || 'Failed to move item');
    } finally {
      setSaving(false);
    }
  };

  const itemName = itemType === 'folder' ? item.name : item.original_name;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <MoveRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">Move Item</h3>
              <p className="text-xs text-slate-400 truncate max-w-xs">{itemName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs font-medium text-slate-600">Select target destination:</p>

          <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
            {/* Root Option */}
            <div
              onClick={() => setSelectedFolderId(null)}
              className={`flex items-center space-x-2.5 p-3 cursor-pointer transition-colors ${
                selectedFolderId === null
                  ? 'bg-indigo-50/80 text-indigo-900 font-semibold'
                  : 'hover:bg-slate-50 text-slate-700'
              }`}
            >
              <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="text-xs">Root (All Files)</span>
            </div>

            {/* Folder List */}
            {loading ? (
              <div className="p-4 text-center text-xs text-slate-400">Loading folder tree...</div>
            ) : folders.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">No subfolders created yet.</div>
            ) : (
              folders.map((f) => (
                <div
                  key={f.id}
                  onClick={() => setSelectedFolderId(f.id)}
                  className={`flex items-center space-x-2.5 p-3 cursor-pointer transition-colors ${
                    selectedFolderId === f.id
                      ? 'bg-indigo-50/80 text-indigo-900 font-semibold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-xs truncate">{f.name}</span>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleMove}
              disabled={saving}
              className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-lg shadow-sm transition-colors"
            >
              {saving ? 'Moving...' : 'Move Here'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
