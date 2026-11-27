import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  PieChart,
  HardDrive,
  TrendingUp,
  FileText,
  AlertTriangle,
  Download,
  Eye,
  Trash2,
  Star,
  CheckCircle2
} from 'lucide-react';
import { dashboardApi } from '../services/api';
import { formatBytes, formatDate, getFileIcon } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const StorageAnalytics = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const { openPreview, openDelete, refreshKey, setCurrentFolderId } = useOutletContext();
  const { error } = useToast();

  useEffect(() => {
    setCurrentFolderId(null);
  }, []);

  useEffect(() => {
    const fetchAnalytics = async () => {
      setLoading(true);
      try {
        const res = await dashboardApi.getAnalytics();
        setAnalytics(res.data);
      } catch (err) {
        console.error('Failed to load storage analytics:', err);
        error('Failed to load storage statistics');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [refreshKey]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-2">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-medium text-slate-400">Computing storage analytics...</p>
      </div>
    );
  }

  const used = analytics?.storage_used_bytes || 0;
  const quota = analytics?.storage_quota_bytes || 524288000;
  const available = analytics?.available_bytes || (quota - used);
  const percentage = analytics?.usage_percentage || 0;
  const breakdown = analytics?.breakdown || [];
  const largestFiles = analytics?.largest_files || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
          <PieChart className="w-6 h-6 text-indigo-600 mr-2" />
          Storage Analytics
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Detailed metrics of your cloud storage consumption, quota limits, and top space consumers.
        </p>
      </div>

      {/* Main Quota Overview Card */}
      <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* Left stats */}
          <div className="space-y-2 md:col-span-2">
            <div className="flex items-center space-x-2 text-xs font-bold text-indigo-600 uppercase tracking-wider">
              <HardDrive className="w-4 h-4" />
              <span>Storage Quota Breakdown</span>
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-black text-slate-900">{formatBytes(used)}</span>
              <span className="text-sm font-semibold text-slate-400">used of {formatBytes(quota)}</span>
            </div>
            <p className="text-xs text-slate-500">
              You have <strong className="text-slate-800">{formatBytes(available)}</strong> free storage space remaining.
            </p>

            {/* Storage Progress Bar */}
            <div className="w-full bg-slate-100 rounded-full h-3 mt-4 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  percentage > 90 ? 'bg-rose-500' : percentage > 75 ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(percentage, 2)}%` }}
              />
            </div>
          </div>

          {/* Right percentage pill */}
          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 text-center flex flex-col items-center justify-center">
            <span className="text-4xl font-extrabold text-indigo-600 tracking-tight">{percentage}%</span>
            <span className="text-xs font-medium text-slate-500 mt-1">Total Capacity Utilized</span>
          </div>
        </div>
      </div>

      {/* Breakdown by Category */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 mb-4">File Category Breakdown</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {breakdown.map((item, index) => {
            const pct = used > 0 ? ((item.size_bytes / used) * 100).toFixed(1) : 0;
            return (
              <div key={index} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800 flex items-center">
                    <span
                      className="w-2.5 h-2.5 rounded-full mr-2 shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.category}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">{pct}%</span>
                </div>
                <div className="text-lg font-bold text-slate-900">{formatBytes(item.size_bytes)}</div>
                <div className="text-[11px] text-slate-400 mt-1">{item.count} items stored</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Largest Files Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 md:p-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Top Largest Files</h3>
            <p className="text-xs text-slate-400">Files consuming the most cloud storage space</p>
          </div>
        </div>

        {largestFiles.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-400">No active files stored.</div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <span className="flex-1">File Name</span>
              <span className="w-32 text-center">Category</span>
              <span className="w-28 text-right">Size</span>
              <span className="w-24 text-right">Actions</span>
            </div>

            {largestFiles.map((file) => (
              <div
                key={file.id}
                onClick={() => openPreview(file)}
                className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/60 cursor-pointer transition-colors"
              >
                <div className="flex items-center space-x-3 flex-1 min-w-0 pr-4">
                  <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                    {getFileIcon(file.file_extension, 'w-4 h-4')}
                  </div>
                  <span className="text-xs font-semibold text-slate-800 truncate" title={file.original_name}>
                    {file.original_name}
                  </span>
                </div>

                <div className="w-32 text-center text-xs text-slate-500 shrink-0 font-medium uppercase">
                  {file.file_extension}
                </div>

                <div className="w-28 text-right text-xs font-bold text-slate-800 shrink-0">
                  {formatBytes(file.file_size)}
                </div>

                <div className="w-24 flex items-center justify-end space-x-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => openPreview(file)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Preview"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openDelete(file, 'file')}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
