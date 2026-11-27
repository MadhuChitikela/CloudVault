import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Cloud,
  Download,
  Lock,
  KeyRound,
  ShieldCheck,
  Eye,
  AlertCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { sharesApi } from '../services/api';
import { formatBytes, formatDate, getFileIcon } from '../utils/formatters';

export const SharedLinkAccess = () => {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [shareInfo, setShareInfo] = useState(null);
  const [password, setPassword] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const fetchInfo = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await sharesApi.getPublicShareInfo(token);
        setShareInfo(res.data);
        if (!res.data.is_password_required) {
          setUnlocked(true);
        }
      } catch (err) {
        console.error('Share link access error:', err);
        setErrorMsg(
          err.response?.data?.detail || 'This shared link is invalid, expired, or has been revoked by the owner.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchInfo();
  }, [token]);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) return;

    setVerifyingPassword(true);
    try {
      const res = await sharesApi.verifyPublicPassword(token, password.trim());
      setShareInfo(res.data);
      setUnlocked(true);
    } catch (err) {
      console.error('Password verification error:', err);
      alert(err.response?.data?.detail || 'Incorrect password');
    } finally {
      setVerifyingPassword(false);
    }
  };

  const ext = (shareInfo?.file_extension || '').toLowerCase();
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext);
  const isPdf = ext === 'pdf';
  const isText = ['txt', 'md', 'json', 'py', 'js', 'html', 'css', 'csv'].includes(ext);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-between p-4 md:p-8">
      {/* Top Navbar */}
      <header className="w-full max-w-5xl flex items-center justify-between py-4 border-b border-slate-200">
        <Link to="/" className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center shadow-md shadow-indigo-100">
            <Cloud className="w-5 h-5" />
          </div>
          <span className="font-bold text-slate-900 text-lg tracking-tight">CloudVault</span>
        </Link>
        <div className="flex items-center space-x-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Encrypted AWS S3 Share</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="w-full max-w-4xl my-8 flex-1 flex flex-col items-center justify-center">
        {loading ? (
          <div className="text-center py-16 space-y-3">
            <div className="w-10 h-10 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs font-medium text-slate-500">Validating security token...</p>
          </div>
        ) : errorMsg ? (
          <div className="bg-white rounded-3xl p-10 max-w-md w-full border border-slate-200 shadow-xl text-center">
            <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Access Denied</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6">{errorMsg}</p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-sm transition-colors"
            >
              Go to CloudVault
            </Link>
          </div>
        ) : !unlocked ? (
          /* Password Protected Prompt */
          <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-slate-200 shadow-xl text-center animate-fade-in">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">Password Protected</h3>
            <p className="text-xs text-slate-500 mb-6">
              The owner has protected <strong>"{shareInfo.file_name}"</strong> with a password. Please enter it to access the file.
            </p>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter file password..."
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm rounded-xl pl-10 pr-4 py-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={verifyingPassword}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-1.5"
              >
                <span>{verifyingPassword ? 'Verifying...' : 'Unlock File'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          /* Unlocked File Viewer Card */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full overflow-hidden animate-fade-in">
            {/* Top file summary bar */}
            <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center shrink-0">
                  {getFileIcon(shareInfo.file_extension, 'w-6 h-6')}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{shareInfo.file_name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {formatBytes(shareInfo.file_size)} • Shared by {shareInfo.created_by_name}
                  </p>
                </div>
              </div>

              {shareInfo.download_url && (
                <a
                  href={shareInfo.download_url}
                  download={shareInfo.file_name}
                  className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm shadow-indigo-100 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download File</span>
                </a>
              )}
            </div>

            {/* In-browser preview box */}
            <div className="p-6 bg-slate-50 min-h-[400px] flex items-center justify-center">
              {isImage && shareInfo.view_url ? (
                <img
                  src={shareInfo.view_url}
                  alt={shareInfo.file_name}
                  className="max-h-[60vh] max-w-full object-contain rounded-xl shadow-md border border-slate-200"
                />
              ) : isPdf && shareInfo.view_url ? (
                <iframe
                  src={`${shareInfo.view_url}#toolbar=1`}
                  title={shareInfo.file_name}
                  className="w-full h-[65vh] rounded-xl border border-slate-200 shadow-sm bg-white"
                />
              ) : isText && shareInfo.text_content ? (
                <div className="w-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden text-left">
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 text-xs font-mono font-medium text-slate-600">
                    {shareInfo.file_name}
                  </div>
                  <pre className="p-4 text-xs font-mono text-slate-800 leading-relaxed overflow-auto max-h-[50vh]">
                    <code>{shareInfo.text_content}</code>
                  </pre>
                </div>
              ) : (
                <div className="text-center p-8">
                  <div className="w-16 h-16 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center justify-center mx-auto mb-3">
                    {getFileIcon(shareInfo.file_extension, 'w-8 h-8')}
                  </div>
                  <p className="text-xs font-semibold text-slate-700 mb-1">
                    Ready to download securely
                  </p>
                  <p className="text-[11px] text-slate-400">
                    This file is encrypted and verified with AWS S3 SHA-256.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-xs text-slate-400 text-center py-4">
        Powered by CloudVault • AWS S3 Object Storage & PostgreSQL Security
      </footer>
    </div>
  );
};
