import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Loader2, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { subscribeToTableChanges, workspaceApi, type AssignmentMemberRow } from '../../lib/workspace';

export const MemberAssignmentsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [rows, setRows] = useState<AssignmentMemberRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { status: string; progress: number; blocked_reason: string; submission_note: string }>>({});
  const [savingId, setSavingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await workspaceApi.listMyAssignments();
      setRows(data);
      setDrafts(current => {
        const merged = { ...current };
        data.forEach(row => {
          if (!merged[row.id]) merged[row.id] = {
            status: row.status, progress: row.progress,
            blocked_reason: row.blocked_reason || '', submission_note: row.submission_note || '',
          };
        });
        return merged;
      });
      setError('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load your assignments.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => { void load(); };
    const stop = subscribeToTableChanges('assignment_members', undefined, refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { stop?.(); window.clearInterval(timer); };
  }, [load]);

  const updateDraft = (id: string, patch: Partial<{ status: string; progress: number; blocked_reason: string; submission_note: string }>) =>
    setDrafts(current => ({ ...current, [id]: { ...current[id], ...patch } }));

  const save = async (row: AssignmentMemberRow) => {
    const draft = drafts[row.id];
    if (!draft) return;
    setSavingId(row.id); setError(''); setSuccess('');
    try {
      await workspaceApi.updateMemberProgress(row.id, {
        status: draft.status, progress: draft.progress,
        blocked_reason: draft.blocked_reason.trim() || null,
        submission_note: draft.submission_note.trim() || null,
      });
      setSuccess('Your assignment progress has been updated. The admin will see the change.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save progress.'); }
    finally { setSavingId(''); }
  };

  const label = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());

  return <div className="space-y-6">
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-[var(--text)]">My Assigned Work</h1><p className="mt-1 text-xs text-[var(--text-muted)]">Update progress and send work for review. Changes sync with the admin workspace.</p></div>
      <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text)]"><RefreshCw className="h-4 w-4"/> Refresh</button>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    {success && <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{success}</p>}
    {loading ? <p className="p-6 text-xs text-[var(--text-muted)]">Loading assigned work…</p> : rows.length === 0 ? <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--text-muted)]">No assignments have been assigned to your linked team profile yet.</div> : <div className="space-y-4">
      {rows.map(row => {
        const task = row.assignment;
        const draft = drafts[row.id];
        if (!task || !draft) return null;
        const closed = ['completed','cancelled'].includes(row.status);
        return <article key={row.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <div><h2 className="text-base font-bold text-[var(--text)]">{task.title}</h2><p className="mt-1 text-xs text-[var(--text-muted)]">{task.description}</p></div>
            <span className="w-fit rounded-lg bg-indigo-100 px-2.5 py-1 text-[10px] font-bold uppercase text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{task.priority}</span>
          </div>
          {task.instructions && <div className="rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)] whitespace-pre-wrap">{task.instructions}</div>}
          <div className="flex flex-wrap gap-3 text-[10px] text-[var(--text-muted)]"><span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5"/>{task.due_date ? `Due ${task.due_date}` : 'No due date'}</span><span>Status: {label(row.status)}</span></div>
          {row.admin_feedback && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200"><strong>Admin feedback:</strong> {row.admin_feedback}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-[var(--text-muted)]">Progress: {draft.progress}%<input disabled={closed} type="range" min="0" max="100" step="5" value={draft.progress} onChange={e => updateDraft(row.id,{progress:Number(e.target.value)})} className="mt-2 w-full"/></label>
            <label className="text-xs text-[var(--text-muted)]">Status<select disabled={closed} value={draft.status} onChange={e => updateDraft(row.id,{status:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs text-[var(--text)]"><option value="assigned">Assigned</option><option value="accepted">Accepted</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="submitted_for_review">Submitted for review</option></select></label>
            <label className="text-xs text-[var(--text-muted)]">Blocked reason (if any)<input disabled={closed} value={draft.blocked_reason} onChange={e => updateDraft(row.id,{blocked_reason:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs text-[var(--text)]" placeholder="What is blocking this task?"/></label>
            <label className="text-xs text-[var(--text-muted)] sm:col-span-2">Progress note / submission details<textarea disabled={closed} rows={3} value={draft.submission_note} onChange={e => updateDraft(row.id,{submission_note:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs text-[var(--text)]" placeholder="Tell the admin what is done or what needs review…"/></label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-teal-500" style={{width:`${row.progress}%`}}/></div>
            <button type="button" disabled={closed || savingId === row.id} onClick={() => void save(row)} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{savingId === row.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Send className="h-4 w-4"/>} Save update</button>
          </div>
        </article>;
      })}
    </div>}
    <p className="text-[10px] text-[var(--text-muted)]">Signed in as {currentUser?.email || 'member account'}.</p>
  </div>;
};
