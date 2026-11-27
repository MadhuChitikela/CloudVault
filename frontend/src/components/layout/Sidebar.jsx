import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Cloud,
  FolderOpen,
  Clock,
  Share2,
  Trash2,
  PieChart,
  User,
  Settings,
  LayoutDashboard,
  LogOut,
  HardDrive,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatBytes } from '../../utils/formatters';

export const Sidebar = ({ onOpenUpload, onOpenNewFolder }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'My Files', path: '/files', icon: FolderOpen },
    { label: 'Recent Files', path: '/recent', icon: Clock },
    { label: 'Shared Files', path: '/shared', icon: Share2 },
    { label: 'Recycle Bin', path: '/recycle-bin', icon: Trash2 },
    { label: 'Storage Analytics', path: '/analytics', icon: PieChart },
    { label: 'User Profile', path: '/profile', icon: User },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const quota = user?.storage_quota_bytes || 524288000;
  const used = user?.storage_used_bytes || 0;
  const usagePercent = Math.min(100, Math.round((used / quota) * 100));

  let barColor = 'bg-indigo-600';
  if (usagePercent >= 90) barColor = 'bg-rose-500';
  else if (usagePercent >= 75) barColor = 'bg-amber-500';

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between h-screen sticky top-0 shrink-0 select-none z-30">
      {/* Top Header / Brand */}
      <div>
        <div className="p-5 flex items-center space-x-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-100">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <h1 className="font-bold text-slate-900 text-lg tracking-tight">CloudVault</h1>
              <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-full border border-indigo-100">
                PRO
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium flex items-center">
              <ShieldCheck className="w-3 h-3 text-emerald-500 mr-1" />
              S3 Secure Storage
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-sm shadow-indigo-50/50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`w-5 h-5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="flex-1">{item.label}</span>
                    {isActive && <ChevronRight className="w-4 h-4 text-indigo-500" />}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Storage Meter & User Footer */}
      <div className="p-4 border-t border-slate-100 space-y-4">
        {/* Storage Bar Card */}
        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2 font-medium">
            <span className="flex items-center">
              <HardDrive className="w-3.5 h-3.5 mr-1 text-slate-400" />
              Storage Used
            </span>
            <span className="font-semibold text-slate-900">{usagePercent}%</span>
          </div>

          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mb-2">
            <div
              className={`h-full ${barColor} rounded-full transition-all duration-500`}
              style={{ width: `${Math.max(usagePercent, 2)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>{formatBytes(used)}</span>
            <span>of {formatBytes(quota)}</span>
          </div>
        </div>

        {/* User Profile Info & Logout */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-semibold text-sm shrink-0 shadow-sm">
              {user?.full_name ? user.full_name[0].toUpperCase() : 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user?.full_name || 'CloudVault User'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
