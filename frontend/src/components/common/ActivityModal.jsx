import React, { useState, useEffect } from 'react';
import { X, Clock, Upload, Download, Trash2, RotateCcw, Share2, FolderPlus, LogIn, Edit2, ShieldAlert } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';

export const ActivityModal = ({ isOpen, onClose }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    const fetchActivity = async () => {
      setLoading(true);
      try {
        const res = await api.get('/activity', { params: { limit: 30 } });
        setActivities(res.data);
      } catch (err) {
        console.error('Failed to fetch activity logs:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [isOpen]);

  if (!isOpen) return null;

  const getActionBadge = (action) => {
    switch (action) {
      case 'UPLOAD':
        return { icon: <Upload className="w-3.5 h-3.5 text-emerald-600" />, bg: 'bg-emerald-50 border-emerald-100' };
      case 'DOWNLOAD':
        return { icon: <Download className="w-3.5 h-3.5 text-blue-600" />, bg: 'bg-blue-50 border-blue-100' };
      case 'DELETE':
      case 'PERMANENT_DELETE':
        return { icon: <Trash2 className="w-3.5 h-3.5 text-rose-600" />, bg: 'bg-rose-50 border-rose-100' };
      case 'RESTORE':
        return { icon: <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />, bg: 'bg-indigo-50 border-indigo-100' };
      case 'SHARE_LINK':
      case 'SHARE_USER':
        return { icon: <Share2 className="w-3.5 h-3.5 text-purple-600" />, bg: 'bg-purple-50 border-purple-100' };
      case 'CREATE_FOLDER':
        return { icon: <FolderPlus className="w-3.5 h-3.5 text-amber-600" />, bg: 'bg-amber-50 border-amber-100' };
      case 'LOGIN':
        return { icon: <LogIn className="w-3.5 h-3.5 text-cyan-600" />, bg: 'bg-cyan-50 border-cyan-100' };
      default:
        return { icon: <Clock className="w-3.5 h-3.5 text-slate-600" />, bg: 'bg-slate-50 border-slate-100' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">Activity & Security Audit Log</h3>
              <p className="text-xs text-slate-400">All file operations and session events</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 divide-y divide-slate-100">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Loading audit trail...</div>
          ) : activities.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">No activity logged yet.</div>
          ) : (
            activities.map((item) => {
              const badge = getActionBadge(item.action);
              return (
                <div key={item.id} className="py-3 flex items-start space-x-3 first:pt-0 last:pb-0">
                  <div className={`p-2 rounded-xl border shrink-0 mt-0.5 ${badge.bg}`}>
                    {badge.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800">{item.action}</p>
                    <p className="text-xs text-slate-600 truncate mt-0.5">{item.details}</p>
                    <div className="flex items-center space-x-2 mt-1 text-[11px] text-slate-400">
                      <span>{formatDate(item.created_at)}</span>
                      {item.ip_address && <span>• IP: {item.ip_address}</span>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
