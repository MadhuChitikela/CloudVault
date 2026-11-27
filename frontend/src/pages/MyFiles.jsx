import React, { useState, useEffect } from 'react';
import { useOutletContext, useSearchParams, useNavigate } from 'react-router-dom';
import {
  FolderOpen,
  Files,
  LayoutGrid,
  List,
  Filter,
  ArrowUpDown,
  Search,
  Plus,
  FolderPlus,
  HardDrive
} from 'lucide-react';
import { filesApi, foldersApi } from '../services/api';
import { FileCard } from '../components/files/FileCard';
import { FileRow } from '../components/files/FileRow';
import { FolderCard } from '../components/files/FolderCard';
import { Breadcrumb } from '../components/files/Breadcrumb';
import { useToast } from '../context/ToastContext';

export const MyFiles = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [fileTypeFilter, setFileTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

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

  // Root view: currentFolderId is null
  useEffect(() => {
    setCurrentFolderId(null);
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setSearchQuery(qParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const loadContent = async () => {
      setLoading(true);
      try {
        const [filesRes, foldersRes] = await Promise.all([
          filesApi.listFiles({
            folder_id: null,
            file_type: fileTypeFilter !== 'all' ? fileTypeFilter : undefined,
            search: searchQuery.trim() ? searchQuery.trim() : undefined,
            sort_by: sortBy,
            sort_order: sortOrder,
          }),
          foldersApi.listFolders(null),
        ]);

        setFiles(filesRes.data);
        setFolders(foldersRes.data);
      } catch (err) {
        console.error('Failed to load root files:', err);
        error('Failed to load files and folders');
      } finally {
        setLoading(false);
      }
    };

    loadContent();
  }, [refreshKey, fileTypeFilter, sortBy, sortOrder, searchQuery]);

  const handleNavigateFolder = (folderId) => {
    navigate(`/files/folder/${folderId}`);
  };

  const breadcrumbItems = [{ id: null, name: 'All Files (Root)' }];

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Title & Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">My Files</h2>
          <Breadcrumb items={breadcrumbItems} onSelect={() => {}} />
        </div>

        {/* Filters, Sorters & View Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* File Type Filter */}
          <div className="relative">
            <select
              value={fileTypeFilter}
              onChange={(e) => setFileTypeFilter(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2 pr-7 appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-2xs"
            >
              <option value="all">All File Types</option>
              <option value="documents">Documents (PDF, Word, TXT)</option>
              <option value="images">Images (PNG, JPG, SVG)</option>
              <option value="spreadsheets">Spreadsheets (Excel, CSV)</option>
              <option value="presentations">Presentations (PPTX)</option>
              <option value="archives">Archives (ZIP, TAR)</option>
              <option value="media">Media (Video, Audio)</option>
              <option value="code">Code & Data (JSON, Python)</option>
            </select>
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Sort By */}
          <div className="relative">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split('-');
                setSortBy(sb);
                setSortOrder(so);
              }}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2 pr-7 appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-2xs"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="name-asc">Name (A - Z)</option>
              <option value="name-desc">Name (Z - A)</option>
              <option value="size-desc">Size (Largest)</option>
              <option value="size-asc">Size (Smallest)</option>
            </select>
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* View Mode Toggle: Grid vs List */}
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

      {/* Loading state */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-2">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-400">Loading files and folders...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Folders Section */}
          {folders.length > 0 && (
            <div>
              <div className="flex items-center space-x-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Folders ({folders.length})</span>
              </div>

              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {folders.map((folder) => (
                    <FolderCard
                      key={folder.id}
                      folder={folder}
                      onNavigate={handleNavigateFolder}
                      onRename={openRename}
                      onMove={openMove}
                      onDelete={openDelete}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
                  {folders.map((folder) => (
                    <FileRow
                      key={folder.id}
                      item={folder}
                      type="folder"
                      onNavigate={handleNavigateFolder}
                      onRename={openRename}
                      onMove={openMove}
                      onDelete={openDelete}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Files Section */}
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">
              <Files className="w-3.5 h-3.5" />
              <span>Files ({files.length})</span>
            </div>

            {files.length === 0 ? (
              <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                <Files className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h4 className="font-bold text-slate-800 text-sm mb-1">
                  {searchQuery || fileTypeFilter !== 'all' ? 'No matching files found' : 'No files in this folder'}
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {searchQuery || fileTypeFilter !== 'all'
                    ? 'Try clearing your search query or filters to see more results.'
                    : 'Drag and drop files here or click the "Upload" button in the header.'}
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
      )}
    </div>
  );
};
