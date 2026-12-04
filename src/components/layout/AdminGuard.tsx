import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { AdminLoginPage } from '../../features/auth/AdminLoginPage';
import { AdminLayout } from './AdminLayout';

interface AdminGuardProps {
  children: React.ReactNode;
}

export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
  const { role, authLoading } = useAuth();

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-sm text-slate-300">Checking secure admin session…</div>;
  }

  // If visitor attempts to access /admin directly without session -> Show secure login card ONLY
  if (role !== 'admin') {
    return <AdminLoginPage />;
  }

  // Once authenticated as admin -> Render full admin control layout
  return <AdminLayout>{children}</AdminLayout>;
};

