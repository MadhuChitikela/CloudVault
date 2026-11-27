import React, { useState } from 'react';
import {
  Search,
  Upload,
  FolderPlus,
  Bell,
  ShieldCheck,
  CheckCircle2,
  HardDrive
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Header = ({ onOpenUpload, onOpenNewFolder, onOpenActivityModal }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/files?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search files, folders, documents... (Press Enter)"
          className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-xl pl-10 pr-4 py-2 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        />
      </form>

      {/* Right Controls */}
      <div className="flex items-center space-x-3">
        {/* Cloud Status Pill */}
        <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>AWS S3 Encrypted</span>
        </div>

        {/* Activity Feed Button */}
        {onOpenActivityModal && (
          <button
            onClick={onOpenActivityModal}
            title="Recent Activity"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition-colors relative"
          >
            <Bell className="w-4 h-4" />
          </button>
        )}

        {/* New Folder Button */}
        <button
          onClick={onOpenNewFolder}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm"
        >
          <FolderPlus className="w-4 h-4 text-indigo-600" />
          <span className="hidden md:inline">New Folder</span>
        </button>

        {/* Upload Button */}
        <button
          onClick={onOpenUpload}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200 active:scale-95"
        >
          <Upload className="w-4 h-4" />
          <span>Upload</span>
        </button>
      </div>
    </header>
  );
};
