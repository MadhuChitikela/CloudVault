import React, { useState } from 'react';
import {
  X,
  Link2,
  UserPlus,
  Copy,
  Check,
  Shield,
  Clock,
  Eye,
  Download,
  KeyRound
} from 'lucide-react';
import { sharesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export const ShareModal = ({ file, isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState('link'); // 'link' or 'user'
  const [permission, setPermission] = useState('view'); // 'view' or 'download'
  const [expiresInHours, setExpiresInHours] = useState(24);
  const [password, setPassword] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { success, error } = useToast();

  if (!isOpen || !file) return null;

  const handleGenerateLink = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await sharesApi.createShareLink({
        file_id: file.id,
        permission,
        expires_in_hours: expiresInHours ? parseInt(expiresInHours, 10) : null,
        password: password.trim() ? password.trim() : null,
      });

      // Format frontend link URL
      const fullUrl = `${window.location.origin}/share/${res.data.share_token}`;
      setGeneratedLink(fullUrl);
      success('Shareable link generated!');
    } catch (err) {
      console.error('Share link failed:', err);
      error(err.response?.data?.detail || 'Failed to generate share link');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareWithUser = async (e) => {
    e.preventDefault();
    if (!targetEmail.trim()) return;

    setSubmitting(true);
    try {
      await sharesApi.shareWithUser({
        file_id: file.id,
        target_email: targetEmail.trim(),
        permission,
      });

      success(`Successfully shared with ${targetEmail}!`);
      setTargetEmail('');
      onClose();
    } catch (err) {
      console.error('Share with user error:', err);
      error(err.response?.data?.detail || 'Failed to share file with user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (generatedLink) {
      navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      success('Link copied to clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900 text-base">Share File</h3>
            <p className="text-xs text-slate-400 truncate max-w-sm">{file.original_name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-100 bg-slate-50/60 p-1.5 mx-6 mt-4 rounded-xl">
          <button
            onClick={() => setActiveTab('link')}
            className={`flex-1 flex items-center justify-center space-x-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'link'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Shareable Link</span>
          </button>
          <button
            onClick={() => setActiveTab('user')}
            className={`flex-1 flex items-center justify-center space-x-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'user'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Share with User</span>
          </button>
        </div>

        {/* Form Content */}
        <div className="p-6">
          {activeTab === 'link' ? (
            <form onSubmit={handleGenerateLink} className="space-y-4">
              {/* Permission & Expiration */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Access Permission
                  </label>
                  <select
                    value={permission}
                    onChange={(e) => setPermission(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl p-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="view">View Only</option>
                    <option value="download">Can Download</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Link Expiration
                  </label>
                  <select
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl p-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="1">1 Hour</option>
                    <option value="24">24 Hours (1 Day)</option>
                    <option value="168">7 Days</option>
                    <option value="720">30 Days</option>
                    <option value="">Never Expires</option>
                  </select>
                </div>
              </div>

              {/* Password Protection */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password Protection (Optional)
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password to require before access..."
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Generate Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-sm shadow-indigo-100 transition-colors flex items-center justify-center space-x-1.5"
              >
                <Link2 className="w-4 h-4" />
                <span>{submitting ? 'Generating...' : 'Create Secure Link'}</span>
              </button>

              {/* Generated Link Box */}
              {generatedLink && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 mt-4 animate-fade-in">
                  <p className="text-xs font-semibold text-emerald-900">
                    Share link generated with token authentication:
                  </p>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedLink}
                      className="flex-1 bg-white border border-emerald-200 text-emerald-950 text-xs rounded-lg px-2.5 py-1.5 font-mono select-all focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg shadow-xs flex items-center space-x-1 shrink-0 transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleShareWithUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Recipient User Email
                </label>
                <input
                  type="email"
                  required
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="e.g. colleague@company.com"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Access Level
                </label>
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl p-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="view">View Only</option>
                  <option value="download">Can Download</option>
                </select>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs text-slate-500">
                The specified user will see this file in their "Shared Files &gt; Shared with Me" section.
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-sm shadow-indigo-100 transition-colors flex items-center justify-center space-x-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'Sharing...' : 'Grant Access'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
