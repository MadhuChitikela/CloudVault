import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  Cloud,
  ShieldCheck,
  HardDrive,
  RefreshCw,
  Users,
  CheckCircle2,
  AlertCircle,
  Database,
  Lock
} from 'lucide-react';
import { healthApi, userApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatBytes, formatDate } from '../utils/formatters';

export const Settings = () => {
  const { user } = useAuth();
  const { setCurrentFolderId } = useOutletContext();
  const { success, error } = useToast();

  const [health, setHealth] = useState(null);
  const [testingHealth, setTestingHealth] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    setCurrentFolderId(null);
    checkHealthStatus();
    if (user?.role === 'admin') {
      loadAdminUsers();
    }
  }, [user]);

  const checkHealthStatus = async () => {
    setTestingHealth(true);
    try {
      const res = await healthApi.check();
      setHealth(res.data);
    } catch (err) {
      console.error('Health check failed:', err);
      error('Health check failed');
    } finally {
      setTestingHealth(false);
    }
  };

  const loadAdminUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await userApi.adminListUsers();
      setAdminUsers(res.data);
    } catch (err) {
      console.error('Failed to load admin users:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleUpdateQuota = async (userId, newQuotaMB) => {
    try {
      const bytes = newQuotaMB * 1024 * 1024;
      await userApi.adminUpdateQuota(userId, { storage_quota_bytes: bytes });
      success(`Updated user quota to ${newQuotaMB} MB`);
      loadAdminUsers();
    } catch (err) {
      error('Failed to update quota');
    }
  };

  const handleToggleRole = async (targetUser) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      await userApi.adminUpdateQuota(targetUser.id, { role: newRole });
      success(`User role changed to ${newRole}`);
      loadAdminUsers();
    } catch (err) {
      error('Failed to change role');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center">
          <SettingsIcon className="w-6 h-6 text-indigo-600 mr-2" />
          System Settings & Cloud Infrastructure
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          AWS S3 configuration parameters, object storage health diagnostics, and user quota management.
        </p>
      </div>

      {/* Cloud Infrastructure Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">AWS S3 Object Storage Layer</h3>
              <p className="text-xs text-slate-500">Boto3 Python SDK • Server-Side Encryption AES-256</p>
            </div>
          </div>

          <button
            onClick={checkHealthStatus}
            disabled={testingHealth}
            className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingHealth ? 'animate-spin' : ''}`} />
            <span>Test S3 Connection</span>
          </button>
        </div>

        {health && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">Bucket Status</span>
              <span className="text-sm font-bold text-emerald-600 flex items-center">
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {health.s3_storage?.status === 'connected' ? 'Connected' : 'Active (Local S3)'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">Target Bucket</span>
              <span className="text-sm font-bold text-slate-800 font-mono">
                {health.s3_storage?.bucket || 'cloudvault-storage'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">Database Metadata</span>
              <span className="text-sm font-bold text-emerald-600 flex items-center">
                <Database className="w-4 h-4 mr-1.5 text-emerald-500" />
                {health.database || 'Healthy'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">Presigned Expiration</span>
              <span className="text-sm font-bold text-slate-800 flex items-center">
                <Lock className="w-4 h-4 mr-1.5 text-indigo-500" />
                60 Minutes (3600s)
              </span>
            </div>
          </div>
        )}

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">Security Architecture & Credentials Protection:</p>
          <p>
            AWS Access Key ID and Secret Access Key are held strictly in server environment variables (.env) and never transmitted to the frontend. All client downloads and previews utilize short-lived HMAC-SHA256 Presigned URLs.
          </p>
        </div>
      </div>

      {/* Admin Panel (Visible only to Admin role) */}
      {user?.role === 'admin' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 md:p-8">
          <div className="flex items-center space-x-2 mb-6">
            <Users className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Administrator Console</h3>
              <p className="text-xs text-slate-500">Manage registered users, access roles, and storage quotas</p>
            </div>
          </div>

          {loadingUsers ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading user list...</div>
          ) : (
            <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
              <div className="px-5 py-3 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <span className="flex-1">User</span>
                <span className="w-24 text-center">Role</span>
                <span className="w-32 text-center">Storage Used</span>
                <span className="w-48 text-right">Quota Control</span>
              </div>

              {adminUsers.map((u) => (
                <div key={u.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                  <div className="flex-1 min-w-0 pr-4">
                    <p className="text-xs font-semibold text-slate-800">{u.full_name}</p>
                    <p className="text-[11px] text-slate-400">{u.email} • @{u.username}</p>
                  </div>

                  <div className="w-24 text-center shrink-0">
                    <button
                      onClick={() => handleToggleRole(u)}
                      disabled={u.id === user.id}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase transition-colors ${
                        u.role === 'admin'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                      title={u.id === user.id ? 'Cannot alter own role' : 'Click to toggle role'}
                    >
                      {u.role}
                    </button>
                  </div>

                  <div className="w-32 text-center text-xs text-slate-600 shrink-0">
                    {formatBytes(u.storage_used_bytes)} / {formatBytes(u.storage_quota_bytes)}
                  </div>

                  <div className="w-48 flex items-center justify-end space-x-1.5 shrink-0">
                    <button
                      onClick={() => handleUpdateQuota(u.id, 500)}
                      className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700"
                    >
                      500MB
                    </button>
                    <button
                      onClick={() => handleUpdateQuota(u.id, 1024)}
                      className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700"
                    >
                      1GB
                    </button>
                    <button
                      onClick={() => handleUpdateQuota(u.id, 5120)}
                      className="px-2 py-1 text-[11px] font-medium bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg"
                    >
                      5GB
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
