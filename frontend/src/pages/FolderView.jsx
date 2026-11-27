import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import {
  Folder,
  FolderOpen,
  Files,
  LayoutGrid,
  List,
  ArrowLeft,
  Upload,
  Plus
} from 'lucide-react';
import { filesApi, foldersApi } from '../services/api';
import { FileCard } from '../components/files/FileCard';
import { FileRow } from '../components/files/FileRow';
import { FolderCard } from '../components/files/FolderCard';
import { Breadcrumb } from '../components/files/Breadcrumb';
import { useToast } from '../context/ToastContext';

export const FolderView = () => {
  const { folderId } = useParams();
  const navigate = useNavigate();

  const [folderData, setFolderData] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [files, setFiles] = useState([]);
  const [subfolders, setSubfolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');

  const {
    openPreview,
    openShare,
    openRename,
    openMove,
    openDelete,
    triggerRefresh,
    refreshKey,
    setCurrentFolderId
  } = useOutletContext();

  const { error } = useToast();

  const currentId = parseInt(folderId, 10);

  useEffect(() => {
    setCurrentFolderId(currentId);
  }, [currentId]);

  useEffect(() => {
    const loadFolder = async () => {
      setLoading(true);
      try {
        const [detailRes, filesRes, subfoldersRes] = await Promise.all([
          foldersApi.getFolderDetails(currentId),
          filesApi.listFiles({ folder_id: currentId }),
          foldersApi.listFolders(currentId),
        ]);

        setFolderData(detailRes.data.folder);
        setBreadcrumbs(detailRes.data.breadcrumbs);
        setFiles(filesRes.data);
        setSubfolders(subfoldersRes.data);
      } catch (err) {
        console.error('Failed to load folder:', err);
        error('Folder not found or access denied');
        navigate('/files');
      } finally {
        setLoading(false);
      }
    };

    loadFolder();
  }, [currentId, refreshKey]);

  const handleBreadcrumbSelect = (targetId) => {
    if (targetId === null) {
      navigate('/files');
    } else {
      navigate(`/files/folder/${targetId}`);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-2">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-medium text-slate-400">Loading folder contents...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                if (folderData?.parent_id) {
                  navigate(`/files/folder/${folderData.parent_id}`);
                } else {
                  navigate('/files');
                }
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              title="Go up one folder"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
              <Folder className="w-6 h-6 text-amber-500 fill-amber-500/20 mr-2" />
              {folderData?.name || 'Folder'}
            </h2>
          </div>
          <Breadcrumb items={breadcrumbs} onSelect={handleBreadcrumbSelect} />
        </div>

        {/* View Switcher */}
        <div className="flex items-center space-x-2">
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
      </div>

      {/* Subfolders Section */}
      {subfolders.length > 0 && (
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Subfolders ({subfolders.length})</span>
          </div>

          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {subfolders.map((folder) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  onNavigate={(id) => navigate(`/files/folder/${id}`)}
                  onRename={openRename}
                  onMove={openMove}
                  onDelete={openDelete}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
              {subfolders.map((folder) => (
                <FileRow
                  key={folder.id}
                  item={folder}
                  type="folder"
                  onNavigate={(id) => navigate(`/files/folder/${id}`)}
                  onRename={openRename}
                  onMove={openMove}
                  onDelete={openDelete}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Files in Folder Section */}
      <div>
        <div className="flex items-center space-x-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">
          <Files className="w-3.5 h-3.5" />
          <span>Files ({files.length})</span>
        </div>

        {files.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
            <Files className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="font-bold text-slate-800 text-sm mb-1">Folder is currently empty</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Click the "Upload" button above to add files directly into this directory.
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
    </div>
  );
};
