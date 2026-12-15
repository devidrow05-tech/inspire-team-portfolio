import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { subscribeToTableChanges, workspaceApi, type WorkspaceNotification } from '../../lib/workspace';

export const MemberNotificationsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [items, setItems] = useState<WorkspaceNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setItems(await workspaceApi.listNotifications()); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load notifications.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const stop = subscribeToTableChanges('notifications', currentUser?.id ? `recipient_id=eq.${currentUser.id}` : undefined, () => void load());
    const timer = window.setInterval(() => void load(), 30000);
    return () => { stop?.(); window.clearInterval(timer); };
  }, [load, currentUser?.id]);

  const markRead = async (id: string) => {
    try { await workspaceApi.markNotificationRead(id); setItems(current => current.map(item => item.id === id ? {...item,is_read:true} : item)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update notification.'); }
  };
  const markAll = async () => {
    try { await workspaceApi.markAllNotificationsRead(); setItems(current => current.map(item => ({...item,is_read:true}))); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to mark notifications read.'); }
  };

  return <div className="space-y-6">
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-[var(--text)]">Notifications</h1><p className="mt-1 text-xs text-[var(--text-muted)]">Assignment alerts and workspace updates, synced from the database.</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text)]"><RefreshCw className="h-4 w-4"/> Refresh</button><button type="button" onClick={() => void markAll()} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white"><CheckCheck className="h-4 w-4"/> Mark all read</button></div>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    {loading ? <p className="p-6 text-xs text-[var(--text-muted)]">Loading notifications…</p> : items.length === 0 ? <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><Bell className="mx-auto h-8 w-8 text-[var(--text-muted)]"/><p className="mt-3 text-sm font-semibold text-[var(--text)]">You are all caught up</p><p className="mt-1 text-xs text-[var(--text-muted)]">New assignments and admin updates will appear here.</p></div> : <div className="space-y-2">
      {items.map(item => <article key={item.id} className={`flex flex-col sm:flex-row sm:items-start gap-3 rounded-2xl border p-4 ${item.is_read ? 'border-[var(--border)] bg-[var(--surface)]' : 'border-teal-300 bg-teal-50/70 dark:border-teal-900 dark:bg-teal-950/20'}`}>
        <div className="mt-0.5 rounded-xl bg-[var(--surface-2)] p-2 text-teal-600"><Bell className="h-4 w-4"/></div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xs font-bold text-[var(--text)]">{item.title}</h2>{!item.is_read && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[9px] font-bold text-white">NEW</span>}</div><p className="mt-1 text-xs text-[var(--text-muted)]">{item.body}</p><p className="mt-2 text-[10px] text-[var(--text-muted)]">{new Date(item.created_at).toLocaleString()}</p></div>
        <div className="flex items-center gap-3">{item.link_path && <Link to={item.link_path} className="text-[10px] font-bold text-teal-700 dark:text-teal-300">Open</Link>}{!item.is_read && <button type="button" onClick={() => void markRead(item.id)} className="text-[10px] font-semibold text-[var(--text-muted)]">Mark read</button>}</div>
      </article>)}
    </div>}
  </div>;
};
