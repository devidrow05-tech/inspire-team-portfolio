import React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, FolderGit2, FileStack, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AnimatedButton, AnimatedCard, RevealSection } from '../../components/ui/MotionPrimitives';

export const MemberDashboard: React.FC = () => {
  const { currentUser } = useAuth();

  return (
    <div className="space-y-8">
      <RevealSection className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            Welcome{currentUser?.full_name ? `, ${currentUser.full_name.split(/\\s+/)[0]}` : ''} to your workspace
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Your assigned work and portfolio status will appear here when the member assignment service is enabled.
          </p>
        </div>
        <Link to="/member/tools/image-to-pdf">
          <AnimatedButton type="button" className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm transition">
            <FileStack className="w-4 h-4" />
            <span>Open PDF Tool</span>
          </AnimatedButton>
        </Link>
      </RevealSection>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Workspace status">
        {[
          { label: 'Assigned Work', icon: Briefcase, description: 'Not connected yet' },
          { label: 'Project Reviews', icon: FolderGit2, description: 'Not connected yet' },
          { label: 'Account Access', icon: ShieldCheck, description: 'Authenticated' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <AnimatedCard key={item.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{item.label}</span>
                <Icon className="w-4 h-4 text-teal-600" />
              </div>
              <p className="text-sm font-semibold text-[var(--text)]">{item.description}</p>
            </AnimatedCard>
          );
        })}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevealSection className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-teal-600" /> My Assigned Work
          </h2>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            The admin assignment workflow is not connected to the database yet. No sample assignments are shown, so this area will only display verified work.
          </p>
        </RevealSection>

        <RevealSection className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-indigo-600" /> My Portfolio Projects
          </h2>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Projects are created, assigned to a team profile, and published by an INSPIRE admin. Your profile-linked project list will appear here after member account linking is implemented.
          </p>
          <Link to="/member/submissions" className="inline-flex text-xs font-semibold text-indigo-600 hover:underline">
            View submission status
          </Link>
        </RevealSection>
      </div>
    </div>
  );
};
