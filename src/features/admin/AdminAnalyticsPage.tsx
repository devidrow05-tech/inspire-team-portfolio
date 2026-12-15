import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw, Users, FolderKanban, CheckCircle2, Clock3, AlertTriangle } from 'lucide-react';
import { portfolioApi } from '../../lib/portfolio';
import { workspaceApi, type AssignmentRow, type AssignmentMemberRow } from '../../lib/workspace';

export const AdminAnalyticsPage: React.FC = () => {
  const [members,setMembers]=useState(0);
  const [projects,setProjects]=useState(0);
  const [assignments,setAssignments]=useState<AssignmentRow[]>([]);
  const [assigned,setAssigned]=useState<AssignmentMemberRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try{
      const [m,p,a,am]=await Promise.all([portfolioApi.listMembers(),portfolioApi.listProjects(),workspaceApi.listAssignments(),workspaceApi.listAssignmentMembers()]);
      setMembers(m.length);setProjects(p.length);setAssignments(a);setAssigned(am);
    }catch(e){setError(e instanceof Error?e.message:'Unable to load analytics.');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),30000);return()=>window.clearInterval(timer);},[load]);
  const completed=assigned.filter(x=>x.status==='completed').length;
  const active=assigned.filter(x=>['accepted','in_progress','blocked','submitted_for_review','revision_requested'].includes(x.status)).length;
  const overdue=assigned.filter(x=>x.status!=='completed'&&x.status!=='cancelled'&&x.assignment_id&&assignments.some(a=>a.id===x.assignment_id&&a.due_date&&new Date(a.due_date+'T23:59:59')<new Date())).length;
  const avg=assigned.length?Math.round(assigned.reduce((sum,x)=>sum+x.progress,0)/assigned.length):0;
  const cards=[{label:'Team profiles',value:members,icon:Users},{label:'Portfolio projects',value:projects,icon:FolderKanban},{label:'Assignments',value:assignments.length,icon:BarChart3},{label:'Completed work',value:completed,icon:CheckCircle2},{label:'Active work',value:active,icon:Clock3},{label:'Overdue items',value:overdue,icon:AlertTriangle}];
  return <div className="space-y-6">
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><h1 className="text-2xl font-extrabold text-white">Workspace Analytics</h1><p className="mt-1 text-sm text-slate-400">Metrics calculated from live team, project and assignment records.</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-200"><RefreshCw className="h-4 w-4"/> Refresh</button></header>
    {error&&<p role="alert" className="rounded-xl border border-rose-800 bg-rose-950/30 p-3 text-xs text-rose-300">{error}</p>}
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">{cards.map(card=>{const Icon=card.icon;return <article key={card.label} className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center justify-between text-xs text-slate-400"><span>{card.label}</span><Icon className="h-5 w-5 text-indigo-300"/></div><p className="mt-3 text-3xl font-black text-white">{loading?'—':card.value}</p></article>})}</section>
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3"><div className="flex items-center justify-between"><h2 className="text-sm font-bold text-white">Overall assignment progress</h2><span className="text-lg font-black text-teal-300">{loading?'—':avg+'%'}</span></div><div className="h-3 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-teal-400 transition-all" style={{width:`${avg}%`}}/></div><p className="text-[10px] text-slate-500">{assigned.length} member-assignment records · refreshed every 30 seconds</p></section>
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><h2 className="text-sm font-bold text-white">Priority breakdown</h2><div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">{(['urgent','high','medium','low'] as const).map(priority=><div key={priority} className="rounded-xl bg-slate-950 p-3"><p className="text-[10px] uppercase text-slate-500">{priority}</p><p className="mt-1 text-xl font-bold text-white">{loading?'—':assignments.filter(a=>a.priority===priority).length}</p></div>)}</div></section>
  </div>;
};
