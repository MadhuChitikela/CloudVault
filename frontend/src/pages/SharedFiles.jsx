import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Share2,
  Link2,
  UserCheck,
  Copy,
  Check,
  Trash2,
  Download,
  Eye,
  Clock,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import { sharesApi, filesApi } from '../services/api';
import { formatBytes, formatDate, getFileIcon } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const SharedFiles = () => {
  const [activeTab, setActiveTab] = useState('by_me'); // 'by_me' | 'with_me'
  const [myLinks, setMyLinks] = useState([]);
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  const { openPreview, refreshKey, triggerRefresh } = useOutletContext();
  const { success, error } = useToast();

  const loadShares = async () => {
    setLoading(true);
    try {
      const [linksRes, withMeRes] = await Promise.all([
        sharesApi.listMyLinks(),
        sharesApi.listSharedWithMe(),
      ]);
      setMyLinks(linksRes.data);
      setSharedWithMe(withMeRes.data);
    } catch (err) {
      console.error('Failed to load shares:', err);
      error('Failed to load shared files');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, [refreshKey]);

  const handleCopyLink = (token, linkId) => {
    const fullUrl = `${window.location.origin}/share/${token}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(linkId);
    setTimeout(() => setCopiedId(null), 2000);
    success('Share link copied to clipboard!');
  };

  const handleRevoke = async (linkId) => {
    try {
      await sharesApi.revokeLink(linkId);
      success('Share link revoked');
      triggerRefresh();
    } catch (err) {
      error('Failed to revoke link');
    }
  };

  const handleDownloadSharedWithMe = async (fileId, fileName) => {
    try {
      const res = await filesApi.getDownloadUrl(fileId);
      const link = document.createElement('a');
      link.href = res.data.download_url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      success(`Downloading ${fileName}`);
    } catch (err) {
      error('Download denied or failed');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Title & Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
            <Share2 className="w-6 h-6 text-purple-600 mr-2" />
            Shared Files
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage links you've created and access files shared directly with you.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/60 shadow-2xs">
          <button
            onClick={() => setActiveTab('by_me')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'by_me'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Shared by Me ({myLinks.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('with_me')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'with_me'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Shared with Me ({sharedWithMe.length})</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-2">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-400">Loading shared records...</p>
        </div>
      ) : activeTab === 'by_me' ? (
        /* Tab 1: Shared By Me */
        myLinks.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
            <Link2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="font-bold text-slate-800 text-sm mb-1">No active share links</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              You haven't generated any shareable links yet. Select any file in "My Files" and click "Share" to create one.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
            <div className="px-5 py-3 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <span className="flex-1">File Name</span>
              <span className="w-28 text-center">Permission</span>
              <span className="w-24 text-center">Accessed</span>
              <span className="w-32 text-center">Expires</span>
              <span className="w-28 text-right">Actions</span>
            </div>

            {myLinks.map((link) => (
              <div key={link.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                <div className="flex items-center space-x-3 flex-1 min-w-0 pr-4">
                  <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                    {getFileIcon(link.file_name.split('.').pop(), 'w-4 h-4')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate" title={link.file_name}>
                      {link.file_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatBytes(link.file_size)} • Created {formatDate(link.created_at)}
                    </p>
                  </div>
                </div>

                {/* Permission Badge */}
                <div className="w-28 text-center shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      link.permission === 'download'
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                    }`}
                  >
                    {link.permission === 'download' ? 'Download' : 'View Only'}
                  </span>
                </div>

                {/* Access Count */}
                <div className="w-24 text-center text-xs font-semibold text-slate-700 shrink-0">
                  {link.access_count} view{link.access_count !== 1 ? 's' : ''}
                </div>

                {/* Expiration */}
                <div className="w-32 text-center text-xs text-slate-500 shrink-0">
                  {link.expires_at ? formatDate(link.expires_at) : 'Never'}
                </div>

                {/* Action Buttons */}
                <div className="w-28 flex items-center justify-end space-x-1.5 shrink-0">
                  <button
                    onClick={() => handleCopyLink(link.share_token, link.id)}
                    title="Copy Link"
                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  >
                    {copiedId === link.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <a
                    href={`/share/${link.share_token}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Open Share Page"
                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => handleRevoke(link.id)}
                    title="Revoke Share Link"
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Tab 2: Shared With Me */
        sharedWithMe.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
            <UserCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="font-bold text-slate-800 text-sm mb-1">No files shared with you</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              When other users grant you permission to view or download their files, they will appear here.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
            <div className="px-5 py-3 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <span className="flex-1">File Name</span>
              <span className="w-36 text-center">Shared By</span>
              <span className="w-28 text-center">Permission</span>
              <span className="w-28 text-right">Actions</span>
            </div>

            {sharedWithMe.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                <div className="flex items-center space-x-3 flex-1 min-w-0 pr-4">
                  <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                    {getFileIcon(item.file_name.split('.').pop(), 'w-4 h-4')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate" title={item.file_name}>
                      {item.file_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatBytes(item.file_size)} • Shared {formatDate(item.created_at)}
                    </p>
                  </div>
                </div>

                <div className="w-36 text-center text-xs font-medium text-slate-700 shrink-0">
                  {item.granted_by_name}
                </div>

                <div className="w-28 text-center shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      item.permission === 'download'
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                    }`}
                  >
                    {item.permission === 'download' ? 'Download' : 'View Only'}
                  </span>
                </div>

                <div className="w-28 flex items-center justify-end space-x-2 shrink-0">
                  <button
                    onClick={() =>
                      openPreview({
                        id: item.file_id,
                        original_name: item.file_name,
                        file_extension: item.file_name.split('.').pop(),
                        file_size: item.file_size,
                        created_at: item.created_at,
                      })
                    }
                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Preview File"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {item.permission === 'download' && (
                    <button
                      onClick={() => handleDownloadSharedWithMe(item.file_id, item.file_name)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Download File"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};
