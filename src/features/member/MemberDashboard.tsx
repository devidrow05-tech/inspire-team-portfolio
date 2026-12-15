import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, FolderGit2, FileStack, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { portfolioApi } from '../../lib/portfolio';
import { workspaceApi, type AssignmentMemberRow } from '../../lib/workspace';
import { AnimatedButton, AnimatedCard, RevealSection } from '../../components/ui/MotionPrimitives';

export const MemberDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const [assignments,setAssignments]=useState<AssignmentMemberRow[]>([]);
  const [projects,setProjects]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      if(!currentUser?.team_member_id){setLoading(false);return;}
      try{
        const [work,portfolio]=await Promise.all([
          workspaceApi.listMyAssignments(),
          portfolioApi.listProjects(currentUser.team_member_id),
        ]);
        if(active){setAssignments(work);setProjects(portfolio.length);setError('');}
      }catch(err){if(active)setError(err instanceof Error?err.message:'Unable to load your workspace summary.');}
      finally{if(active)setLoading(false);}
    };
    void load();
    return()=>{active=false;};
  },[currentUser?.team_member_id]);

  const activeWork=assignments.filter(row=>!['completed','cancelled'].includes(row.status)).length;
  const completed=assignments.filter(row=>row.status==='completed').length;
  const cards=[
    {label:'Assigned Work',value:activeWork,icon:Briefcase,description:'Open tasks assigned to you'},
    {label:'Completed Tasks',value:completed,icon:ShieldCheck,description:'Verified completed assignments'},
    {label:'Portfolio Projects',value:projects,icon:FolderGit2,description:'Projects linked to your profile'},
  ];

  return <div className="space-y-8">
    <RevealSection className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
      <div><h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Welcome{currentUser?.full_name ? `, ${currentUser.full_name.split(/\\s+/)[0]}` : ''} to your workspace</h1><p className="text-xs text-[var(--text-muted)] mt-1">Your verified assignments and portfolio activity.</p></div>
      <Link to="/member/tools/image-to-pdf"><AnimatedButton type="button" className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm transition"><FileStack className="w-4 h-4"/><span>Open PDF Tool</span></AnimatedButton></Link>
    </RevealSection>
    {error&&<p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Workspace status">
      {cards.map(item=>{const Icon=item.icon;return <AnimatedCard key={item.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 shadow-sm"><div className="flex items-center justify-between text-xs text-[var(--text-muted)]"><span>{item.label}</span><Icon className="w-4 h-4 text-teal-600"/></div><p className="text-2xl font-bold text-[var(--text)]">{loading?'—':item.value}</p><p className="text-[10px] text-[var(--text-muted)]">{item.description}</p></AnimatedCard>})}
    </section>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-[var(--text)]">Recent assignments</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Latest work assigned by the INSPIRE admin.</p></div><Link to="/member/assignments" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300">All assignments <ArrowUpRight className="h-3.5 w-3.5"/></Link></div>
      {loading?<p className="text-xs text-[var(--text-muted)]">Loading workspace…</p>:assignments.length===0?<p className="text-xs text-[var(--text-muted)]">No assignments have been assigned to your profile yet.</p>:<div className="space-y-3">{assignments.slice(0,4).map(row=><div key={row.id} className="rounded-xl bg-[var(--surface-2)] p-3"><div className="flex flex-wrap justify-between gap-2"><span className="text-xs font-semibold text-[var(--text)]">{row.assignment?.title||'Assignment'}</span><span className="text-[10px] text-[var(--text-muted)]">{row.status.replaceAll('_',' ')}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]"><div className="h-full rounded-full bg-teal-500" style={{width:`${row.progress}%`}}/></div><p className="mt-1 text-right text-[10px] text-[var(--text-muted)]">{row.progress}%</p></div>)}</div>}
    </section>
    <RevealSection className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2"><h2 className="text-sm font-bold text-[var(--text)]">Portfolio permissions</h2><p className="text-xs text-[var(--text-muted)]">Your public profile and portfolio projects are managed by an INSPIRE admin. You can view your assigned work and update progress, but project creation and publishing remain admin-only.</p><Link to="/member/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">View project workspace <ArrowUpRight className="h-3.5 w-3.5"/></Link></RevealSection>
  </div>;
};
