import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Share2,
  ExternalLink,
  Copy,
  Check,
  FileText,
  ShieldCheck,
  Eye,
  Info
} from 'lucide-react';
import { filesApi } from '../../services/api';
import { formatBytes, formatDate, getFileIcon } from '../../utils/formatters';
import { useToast } from '../../context/ToastContext';

export const FilePreviewModal = ({ file, isOpen, onClose, onShareClick }) => {
  const [loading, setLoading] = useState(true);
  const [previewData, setPreviewData] = useState(null);
  const [copied, setCopied] = useState(false);
  const { success, error } = useToast();

  useEffect(() => {
    if (!isOpen || !file) {
      setPreviewData(null);
      return;
    }

    const fetchPreview = async () => {
      setLoading(true);
      try {
        const res = await filesApi.getPreview(file.id);
        setPreviewData(res.data);
      } catch (err) {
        console.error('Failed to load preview:', err);
        error('Could not load file preview');
      } finally {
        setLoading(false);
      }
    };

    fetchPreview();
  }, [isOpen, file]);

  if (!isOpen || !file) return null;

  const handleCopyText = () => {
    if (previewData?.text_content) {
      navigator.clipboard.writeText(previewData.text_content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      success('File content copied to clipboard');
    }
  };

  const handleDownload = async () => {
    try {
      const res = await filesApi.getDownloadUrl(file.id);
      const downloadUrl = res.data.download_url;
      // Open download URL
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file.original_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      success(`Downloading ${file.original_name}`);
    } catch (err) {
      console.error('Download error:', err);
      error('Failed to initiate secure file download');
    }
  };

  const ext = (file.file_extension || '').toLowerCase();
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext);
  const isPdf = ext === 'pdf';
  const isText = previewData?.is_text;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            {getFileIcon(file.file_extension, 'w-6 h-6')}
            <div className="min-w-0">
              <h3 className="font-semibold text-slate-900 text-base truncate max-w-md">
                {file.original_name}
              </h3>
              <p className="text-xs text-slate-400">
                {formatBytes(file.file_size)} • Uploaded {formatDate(file.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {onShareClick && (
              <button
                onClick={() => {
                  onClose();
                  onShareClick(file);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Share</span>
              </button>
            )}

            <button
              onClick={handleDownload}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-50 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50 flex items-center justify-center min-h-[350px]">
          {loading ? (
            <div className="flex flex-col items-center space-y-3">
              <div className="w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-medium text-slate-500">Generating secure presigned view...</p>
            </div>
          ) : isImage && previewData?.view_url ? (
            <div className="max-w-full max-h-full flex items-center justify-center bg-white/80 p-4 rounded-xl border border-slate-200/80 shadow-inner">
              <img
                src={previewData.view_url}
                alt={file.original_name}
                className="max-h-[65vh] max-w-full object-contain rounded-lg shadow-sm"
              />
            </div>
          ) : isPdf && previewData?.view_url ? (
            <div className="w-full h-[68vh] rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-white">
              <iframe
                src={`${previewData.view_url}#toolbar=1`}
                title={file.original_name}
                className="w-full h-full border-none"
              />
            </div>
          ) : isText && previewData?.text_content !== null ? (
            <div className="w-full h-full flex flex-col bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-mono font-medium text-slate-600">
                  {file.original_name} ({previewData.text_content.length} characters)
                </span>
                <button
                  onClick={handleCopyText}
                  className="inline-flex items-center space-x-1 text-xs text-slate-600 hover:text-slate-900 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-xs transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-4 overflow-auto text-xs font-mono text-slate-800 leading-relaxed max-h-[58vh]">
                <code>{previewData.text_content}</code>
              </pre>
            </div>
          ) : (
            /* Document / Binary / Office file preview details */
            <div className="bg-white rounded-2xl p-8 max-w-md w-full border border-slate-200 shadow-sm text-center">
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                {getFileIcon(file.file_extension, 'w-8 h-8')}
              </div>
              <h4 className="font-semibold text-slate-900 text-base mb-1">{file.original_name}</h4>
              <p className="text-xs text-slate-500 mb-6">
                Direct in-browser preview is not available for this binary format. You can securely download this file to open it with your local application.
              </p>

              <div className="bg-slate-50 rounded-xl p-3.5 text-left text-xs space-y-2 mb-6 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-400">File Size:</span>
                  <span className="font-medium text-slate-700">{formatBytes(file.file_size)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">File Type:</span>
                  <span className="font-medium text-slate-700">{file.mime_type || file.file_extension.toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Storage Layer:</span>
                  <span className="font-medium text-indigo-600 flex items-center">
                    <ShieldCheck className="w-3 h-3 mr-1 text-emerald-500" />
                    AWS S3 AES-256
                  </span>
                </div>
              </div>

              <button
                onClick={handleDownload}
                className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm rounded-xl shadow-sm shadow-indigo-100 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Secure File</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
