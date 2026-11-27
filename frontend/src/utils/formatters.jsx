import React from 'react';
import {
  FileText,
  FileImage,
  FileSpreadsheet,
  FileCode,
  FileArchive,
  Film,
  Music,
  File,
  Presentation
} from 'lucide-react';

export function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '—';
  
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function getFileCategory(extension) {
  const ext = (extension || '').toLowerCase().replace('.', '');
  if (['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'md'].includes(ext)) return 'Documents';
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp'].includes(ext)) return 'Images';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'Spreadsheets';
  if (['ppt', 'pptx'].includes(ext)) return 'Presentations';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'Archives';
  if (['mp4', 'avi', 'mov', 'mkv'].includes(ext)) return 'Videos';
  if (['mp3', 'wav', 'ogg'].includes(ext)) return 'Audio';
  if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'py', 'sql', 'sh'].includes(ext)) return 'Code';
  return 'Others';
}

export function getFileIcon(extension, className = "w-5 h-5") {
  const ext = (extension || '').toLowerCase().replace('.', '');

  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext)) {
    return <FileImage className={`${className} text-emerald-500`} />;
  }
  if (['pdf'].includes(ext)) {
    return <FileText className={`${className} text-rose-500`} />;
  }
  if (['doc', 'docx', 'txt', 'rtf', 'odt', 'md'].includes(ext)) {
    return <FileText className={`${className} text-blue-500`} />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext)) {
    return <FileSpreadsheet className={`${className} text-teal-500`} />;
  }
  if (['ppt', 'pptx'].includes(ext)) {
    return <Presentation className={`${className} text-amber-500`} />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return <FileArchive className={`${className} text-purple-500`} />;
  }
  if (['mp4', 'avi', 'mov'].includes(ext)) {
    return <Film className={`${className} text-pink-500`} />;
  }
  if (['mp3', 'wav'].includes(ext)) {
    return <Music className={`${className} text-indigo-500`} />;
  }
  if (['js', 'ts', 'jsx', 'tsx', 'html', 'css', 'py', 'json', 'sql'].includes(ext)) {
    return <FileCode className={`${className} text-cyan-600`} />;
  }

  return <File className={`${className} text-slate-400`} />;
}
