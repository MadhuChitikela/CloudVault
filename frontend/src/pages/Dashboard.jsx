import React, { useState, useEffect } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  HardDrive,
  Files,
  FolderOpen,
  Share2,
  AlertTriangle,
  ArrowUpRight,
  Upload,
  Plus,
  Clock,
  CheckCircle2,
  TrendingUp,
  FileText
} from 'lucide-react';
import { dashboardApi } from '../services/api';
import { formatBytes, formatDate, getFileIcon } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { openPreview, openShare, triggerRefresh, refreshKey } = useOutletContext();
  const { error } = useToast();

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const res = await dashboardApi.getSummary();
        setData(res.data);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
        error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [refreshKey]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <div className="w-10 h-10 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-medium text-slate-500">Loading CloudVault Dashboard...</p>
      </div>
    );
  }

  const storage = data?.storage || {
    storage_used_bytes: 0,
    storage_quota_bytes: 524288000,
    usage_percentage: 0,
    total_files: 0,
    total_folders: 0,
    total_shared_files: 0,
    warning_level: 'normal',
  };

  const fileTypeStats = data?.file_type_stats || [];
  const recentFiles = data?.recent_files || [];
  const recentActivities = data?.recent_activities || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Banner & Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Overview Dashboard</h2>
          <p className="text-xs text-slate-500 mt-1">
            Real-time monitoring of your AWS S3 encrypted cloud files and storage usage.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            to="/analytics"
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-xs transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
            <span>Storage Analytics</span>
          </Link>
          <Link
            to="/files"
            className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-100 transition-colors"
          >
            <span>Browse All Files</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Storage Warning Alert Banner if approaching quota */}
      {storage.warning_level !== 'normal' && (
        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3 ${
            storage.warning_level === 'critical'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <AlertTriangle
            className={`w-5 h-5 shrink-0 ${
              storage.warning_level === 'critical' ? 'text-rose-600' : 'text-amber-600'
            }`}
          />
          <div className="text-xs">
            <span className="font-bold">Storage Alert: </span>
            You have consumed {storage.usage_percentage}% of your allotted quota ({formatBytes(storage.storage_used_bytes)} / {formatBytes(storage.storage_quota_bytes)}). Consider deleting unused files or emptying the Recycle Bin to free up space.
          </div>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Storage Used */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Storage Consumption</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-bold text-slate-900">{formatBytes(storage.storage_used_bytes)}</span>
            <span className="text-xs text-slate-400">/ {formatBytes(storage.storage_quota_bytes)}</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                storage.usage_percentage > 90
                  ? 'bg-rose-500'
                  : storage.usage_percentage > 75
                  ? 'bg-amber-500'
                  : 'bg-indigo-600'
              }`}
              style={{ width: `${Math.max(storage.usage_percentage, 2)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            {storage.usage_percentage}% of quota used
          </p>
        </div>

        {/* Metric 2: Total Files */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Total Files</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Files className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{storage.total_files}</div>
          <p className="text-[11px] text-slate-400 mt-3 font-medium">Active files stored in AWS S3</p>
        </div>

        {/* Metric 3: Total Folders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Organized Folders</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <FolderOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{storage.total_folders}</div>
          <p className="text-[11px] text-slate-400 mt-3 font-medium">Nested directories created</p>
        </div>

        {/* Metric 4: Shared Files */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Active Shares</span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{storage.total_shared_files}</div>
          <p className="text-[11px] text-slate-400 mt-3 font-medium">Active share links generated</p>
        </div>
      </div>

      {/* Storage Breakdown by File Type Visualization */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Storage Distribution by File Type</h3>
            <p className="text-xs text-slate-400">Proportional storage footprint across file categories</p>
          </div>
          <span className="text-xs font-semibold text-slate-700 bg-slate-50 px-3 py-1 rounded-full border border-slate-200">
            {formatBytes(storage.storage_used_bytes)} total
          </span>
        </div>

        {/* Segmented Color Bar */}
        <div className="w-full h-3 bg-slate-100 rounded-full flex overflow-hidden mb-6">
          {storage.storage_used_bytes === 0 ? (
            <div className="w-full bg-slate-200 rounded-full" />
          ) : (
            fileTypeStats
              .filter((c) => c.size_bytes > 0)
              .map((cat, idx) => {
                const pct = (cat.size_bytes / storage.storage_used_bytes) * 100;
                return (
                  <div
                    key={idx}
                    title={`${cat.category}: ${formatBytes(cat.size_bytes)} (${Math.round(pct)}%)`}
                    style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                  />
                );
              })
          )}
        </div>

        {/* Legend Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {fileTypeStats.map((item, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-center">
              <div className="flex items-center justify-center space-x-1.5 mb-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-xs font-semibold text-slate-800 truncate">{item.category}</span>
              </div>
              <p className="text-[11px] font-medium text-slate-600">{formatBytes(item.size_bytes)}</p>
              <p className="text-[10px] text-slate-400">{item.count} file{item.count !== 1 ? 's' : ''}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Two Column Layout: Recently Uploaded Files & Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Files Table (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900 text-sm">Recently Uploaded Files</h3>
            </div>
            <Link to="/files" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              View all
            </Link>
          </div>

          {recentFiles.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl">
              <Files className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">No files uploaded yet</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Click the "Upload" button above to store your first file in CloudVault.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentFiles.map((f) => (
                <div
                  key={f.id}
                  onClick={() => openPreview(f)}
                  className="py-3 flex items-center justify-between hover:bg-slate-50/80 px-2 rounded-xl cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                      {getFileIcon(f.file_extension, 'w-4 h-4')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate" title={f.original_name}>
                        {f.original_name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatBytes(f.file_size)} • {formatDate(f.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openShare(f);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                      title="Share File"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 uppercase">
                      {f.file_extension}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activities (1 col) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex items-center space-x-2 mb-4">
            <Clock className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Recent Activity</h3>
          </div>

          {recentActivities.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">No recent actions logged.</div>
          ) : (
            <div className="space-y-3.5">
              {recentActivities.slice(0, 7).map((act) => (
                <div key={act.id} className="flex items-start space-x-2.5">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-800 truncate">{act.details}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(act.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
