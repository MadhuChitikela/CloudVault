import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { UploadModal } from '../files/UploadModal';
import { CreateFolderModal } from '../files/CreateFolderModal';
import { FilePreviewModal } from '../files/FilePreviewModal';
import { ShareModal } from '../files/ShareModal';
import { RenameModal } from '../files/RenameModal';
import { MoveModal } from '../files/MoveModal';
import { DeleteConfirmModal } from '../files/DeleteConfirmModal';
import { ActivityModal } from '../common/ActivityModal';

export const AppLayout = () => {
  // Modal states
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [shareFile, setShareFile] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null); // { item, type: 'file'|'folder' }
  const [moveTarget, setMoveTarget] = useState(null); // { item, type: 'file'|'folder' }
  const [deleteTarget, setDeleteTarget] = useState(null); // { item, type: 'file'|'folder'|'recycle_empty', isPermanent: bool }
  const [isActivityOpen, setIsActivityOpen] = useState(false);

  // Folder context & global refresh trigger
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const triggerRefresh = () => setRefreshKey((prev) => prev + 1);

  const openPreview = (file) => setPreviewFile(file);
  const openShare = (file) => setShareFile(file);
  const openRename = (item, type = 'file') => setRenameTarget({ item, type });
  const openMove = (item, type = 'file') => setMoveTarget({ item, type });
  const openDelete = (item, type = 'file', isPermanent = false) =>
    setDeleteTarget({ item, type, isPermanent });

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-800">
      {/* Sidebar */}
      <Sidebar
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenNewFolder={() => setIsNewFolderOpen(true)}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          onOpenUpload={() => setIsUploadOpen(true)}
          onOpenNewFolder={() => setIsNewFolderOpen(true)}
          onOpenActivityModal={() => setIsActivityOpen(true)}
        />

        {/* Page Content Outlet */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <Outlet
            context={{
              openPreview,
              openShare,
              openRename,
              openMove,
              openDelete,
              triggerRefresh,
              refreshKey,
              currentFolderId,
              setCurrentFolderId,
            }}
          />
        </main>
      </div>

      {/* Global Modals */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        currentFolderId={currentFolderId}
        onUploadSuccess={triggerRefresh}
      />

      <CreateFolderModal
        isOpen={isNewFolderOpen}
        onClose={() => setIsNewFolderOpen(false)}
        currentFolderId={currentFolderId}
        onCreated={triggerRefresh}
      />

      <FilePreviewModal
        file={previewFile}
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        onShareClick={(f) => setShareFile(f)}
      />

      <ShareModal
        file={shareFile}
        isOpen={!!shareFile}
        onClose={() => setShareFile(null)}
      />

      <RenameModal
        item={renameTarget?.item}
        itemType={renameTarget?.type}
        isOpen={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        onRenamed={triggerRefresh}
      />

      <MoveModal
        item={moveTarget?.item}
        itemType={moveTarget?.type}
        isOpen={!!moveTarget}
        onClose={() => setMoveTarget(null)}
        onMoved={triggerRefresh}
      />

      <DeleteConfirmModal
        item={deleteTarget?.item}
        itemType={deleteTarget?.type}
        isPermanent={deleteTarget?.isPermanent}
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={triggerRefresh}
      />

      <ActivityModal
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
      />
    </div>
  );
};
