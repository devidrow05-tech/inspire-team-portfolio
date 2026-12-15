import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Loader2, Plus, RefreshCw, Users } from 'lucide-react';
import { subscribeToTableChanges, workspaceApi, type AssignmentRow, type AssignmentMemberRow, type WorkspaceMember } from '../../lib/workspace';

export const AdminAssignmentsPage: React.FC = () => {
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [linkedMemberIds, setLinkedMemberIds] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [assignmentMembers, setAssignmentMembers] = useState<AssignmentMemberRow[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, { status: string; progress: number; feedback: string }>>({});
  const [savingReviewId, setSavingReviewId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [hours, setHours] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [memberRows, assignmentRows, memberRowsForAssignments, links] = await Promise.all([
        workspaceApi.listMembers(), workspaceApi.listAssignments(), workspaceApi.listAssignmentMembers(), workspaceApi.listMemberAccountLinks(),
      ]);
      setMembers(memberRows); setAssignments(assignmentRows); setAssignmentMembers(memberRowsForAssignments);
      setLinkedMemberIds(links.map(link => link.member_id));
      setReviewDrafts(current => {
        const merged = { ...current };
        memberRowsForAssignments.forEach(row => {
          if (!merged[row.id]) merged[row.id] = { status: row.status, progress: row.progress, feedback: row.admin_feedback || '' };
        });
        return merged;
      });
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load assignments.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => { void load(); };
    const stopAssignments = subscribeToTableChanges('assignments', undefined, refresh);
    const stopProgress = subscribeToTableChanges('assignment_members', undefined, refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { stopAssignments?.(); stopProgress?.(); window.clearInterval(timer); };
  }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !selected.length) { setError('Enter a title and select at least one team member.'); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await workspaceApi.createAssignment({
        title: title.trim(), description: description.trim(), instructions: instructions.trim(),
        priority, start_date: startDate || null, due_date: dueDate || null,
        estimated_hours: hours ? Number(hours) : null, member_ids: selected,
      });
      setTitle(''); setDescription(''); setInstructions(''); setPriority('medium');
      setStartDate(''); setDueDate(''); setHours(''); setSelected([]);
      setSuccess(selected.some(id => !linkedMemberIds.includes(id))
        ? 'Assignment created. Linked members were notified; profiles without a login will receive assignment alerts after their account is linked.'
        : 'Assignment created and assigned. Member notifications have been sent.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create assignment.'); }
    finally { setSaving(false); }
  };

  const statusLabel = (status: string) => status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

  const saveReview = async (row: AssignmentMemberRow) => {
    const draft = reviewDrafts[row.id];
    if (!draft) return;
    setSavingReviewId(row.id); setError(''); setSuccess('');
    try {
      await workspaceApi.updateAssignmentMemberAdmin(row.id, {
        status: draft.status, progress: draft.progress, admin_feedback: draft.feedback.trim() || null,
      });
      setSuccess('Assignment review saved. The member will receive a notification.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save assignment review.'); }
    finally { setSavingReviewId(''); }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-white">Assignments</h1><p className="mt-1 text-sm text-slate-400">Create work, assign it to team members and track real progress.</p></div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}/> Refresh</button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-800 bg-rose-950/30 p-3 text-xs text-rose-300">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/30 p-3 text-xs text-emerald-300">{success}</p>}

      <form onSubmit={create} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-2 text-white"><Plus className="h-4 w-4 text-indigo-300"/><h2 className="text-sm font-bold">Create and assign work</h2></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs text-slate-300 md:col-span-2">Assignment title<input required maxLength={180} value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white" placeholder="e.g. Build the portfolio landing page"/></label>
          <label className="text-xs text-slate-300 md:col-span-2">Description<textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white" placeholder="Short summary of the task"/></label>
          <label className="text-xs text-slate-300 md:col-span-2">Instructions<textarea rows={3} value={instructions} onChange={e => setInstructions(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white" placeholder="Deliverables, acceptance criteria and any helpful details"/></label>
          <label className="text-xs text-slate-300">Priority<select value={priority} onChange={e => setPriority(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <label className="text-xs text-slate-300">Estimated hours<input type="number" min="0" step="0.5" value={hours} onChange={e => setHours(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white" placeholder="Optional"/></label>
          <label className="text-xs text-slate-300">Start date<input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"/></label>
          <label className="text-xs text-slate-300">Due date<input type="date" min={startDate || undefined} value={dueDate} onChange={e => setDueDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"/></label>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200"><Users className="h-4 w-4 text-indigo-300"/> Assign to team members</div>
          {members.length === 0 ? <p className="text-xs text-amber-300">Create team profiles before assigning work.</p> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {members.map(member => <label key={member.id} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200">
              <input type="checkbox" checked={selected.includes(member.id)} onChange={e => setSelected(current => e.target.checked ? [...current, member.id] : current.filter(id => id !== member.id))}/>
              <span className="min-w-0"><span className="block truncate font-semibold">{member.display_name}</span><span className="block text-[10px] text-slate-500">{member.title || 'Team member'}{member.is_published ? ' · Public profile' : ''} · {linkedMemberIds.includes(member.id) ? 'Login linked' : 'Login not linked'}</span></span>
            </label>)}
          </div>}
        </div>
        <button disabled={saving || !members.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin"/> : <Plus className="h-4 w-4"/>} Create assignment</button>
      </form>

      <section className="space-y-3">
        <div><h2 className="text-base font-bold text-white">Current assignments</h2><p className="mt-1 text-xs text-slate-400">Live database records. This list refreshes automatically every 20 seconds.</p></div>
        {loading ? <div className="p-6 text-xs text-slate-400">Loading assignments…</div> : assignments.length === 0 ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-xs text-slate-400">No assignments have been created yet.</div> : <div className="space-y-3">
          {assignments.map(assignment => {
            const assigned = assignmentMembers.filter(row => row.assignment_id === assignment.id);
            return <article key={assignment.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div><h3 className="text-sm font-bold text-white">{assignment.title}</h3><p className="mt-1 text-xs text-slate-400">{assignment.description || 'No description provided.'}</p></div>
                <span className="w-fit rounded-lg bg-indigo-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-indigo-300">{assignment.priority}</span>
              </div>
              <div className="flex flex-wrap gap-3 text-[10px] text-slate-400"><span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5"/>{assignment.due_date ? `Due ${assignment.due_date}` : 'No due date'}</span><span>{assigned.length} member(s) assigned</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {assigned.map(row => {
                  const draft = reviewDrafts[row.id] || { status: row.status, progress: row.progress, feedback: row.admin_feedback || '' };
                  return <div key={row.id} className="rounded-xl bg-slate-950 p-3 space-y-2">
                    <div className="flex justify-between gap-2 text-xs"><span className="truncate font-semibold text-slate-200">{row.team_members?.display_name || 'Team member'}</span><span className="text-indigo-300">{row.progress}%</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-teal-400" style={{ width: `${row.progress}%` }}/></div>
                    <div className="text-[10px] text-slate-500">{statusLabel(row.status)}</div>
                    {row.submission_note && <p className="rounded-lg bg-slate-900 p-2 text-[10px] text-slate-300">Member note: {row.submission_note}</p>}
                    <label className="block text-[10px] text-slate-400">Review status<select value={draft.status} onChange={e => setReviewDrafts(current => ({...current,[row.id]:{...draft,status:e.target.value}}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white"><option value="assigned">Assigned</option><option value="accepted">Accepted</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="submitted_for_review">Submitted for review</option><option value="revision_requested">Revision requested</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
                    <label className="block text-[10px] text-slate-400">Progress: {draft.progress}%<input type="range" min="0" max="100" step="5" value={draft.progress} onChange={e => setReviewDrafts(current => ({...current,[row.id]:{...draft,progress:Number(e.target.value)}}))} className="mt-1 w-full"/></label>
                    <label className="block text-[10px] text-slate-400">Feedback to member<textarea rows={2} value={draft.feedback} onChange={e => setReviewDrafts(current => ({...current,[row.id]:{...draft,feedback:e.target.value}}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white" placeholder="Add review notes…"/></label>
                    <button type="button" disabled={savingReviewId === row.id} onClick={() => void saveReview(row)} className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{savingReviewId === row.id ? 'Saving…' : 'Save review'}</button>
                  </div>;
                })}
              </div>
            </article>;
          })}
        </div>}
      </section>
    </div>
  );
};
