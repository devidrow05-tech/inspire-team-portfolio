import { supabase } from './supabase';

const baseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
const apiKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || '';

async function request<T>(table: string, query = '', init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please sign in to continue.');
  const response = await fetch(`${baseUrl}/rest/v1/${table}${query}`, {
    ...init,
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || body?.details || body?.hint || 'Unable to load workspace data.');
  return body as T;
}

export interface WorkspaceMember {
  id: string;
  display_name: string;
  title: string;
  is_published: boolean;
}
export interface AssignmentRow {
  id: string;
  title: string;
  description: string;
  instructions: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  created_at: string;
  updated_at: string;
  created_by: string;
}
export interface AssignmentMemberRow {
  id: string;
  assignment_id: string;
  member_id: string;
  status: string;
  progress: number;
  blocked_reason: string | null;
  submission_note: string | null;
  admin_feedback: string | null;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  assignment?: AssignmentRow;
  team_members?: { display_name: string } | null;
}
export interface MemberAccountLink { member_id: string; auth_user_id: string; linked_at: string; }\nexport interface WorkspaceNotification {
  id: string;
  recipient_id: string;
  type: string;
  title: string;
  body: string | null;
  link_path: string | null;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
}
export interface ActivityLog {
  id: number;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  outcome: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const workspaceApi = {
  listMembers: () => request<WorkspaceMember[]>('team_members', '?select=id,display_name,title,is_published&order=display_name.asc'),\n  listMemberAccountLinks: () => request<MemberAccountLink[]>('member_accounts', '?select=member_id,auth_user_id,linked_at'),
  listAssignments: () => request<AssignmentRow[]>('assignments', '?select=*&deleted_at=is.null&order=created_at.desc'),
  listAssignmentMembers: () => request<AssignmentMemberRow[]>('assignment_members', '?select=*,team_members(display_name)&order=updated_at.desc'),
  listMyAssignments: () => request<AssignmentMemberRow[]>('assignment_members', '?select=*,assignment:assignments(id,title,description,instructions,priority,start_date,due_date,estimated_hours,created_at)&order=updated_at.desc'),
  async createAssignment(input: {
    title: string; description: string; instructions: string; priority: string;
    start_date: string | null; due_date: string | null; estimated_hours: number | null; member_ids: string[];
  }) {
    const rows = await request<AssignmentRow[]>('assignments', '', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        title: input.title, description: input.description, instructions: input.instructions,
        priority: input.priority, start_date: input.start_date, due_date: input.due_date,
        estimated_hours: input.estimated_hours,
      }),
    });
    const assignment = rows[0];
    try {
      await request('assignment_members', '', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(input.member_ids.map((member_id) => ({ assignment_id: assignment.id, member_id }))),
      });
    } catch (error) {
      await request('assignments', `?id=eq.${encodeURIComponent(assignment.id)}`, { method: 'DELETE' }).catch(() => undefined);
      throw error;
    }
    return assignment;
  },
  updateAssignmentMemberAdmin: (id: string, input: { status: string; progress: number; admin_feedback: string | null }) => request<AssignmentMemberRow[]>(\n    'assignment_members', `?id=eq.\${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(input) },\n  ),\n  updateMemberProgress: (id: string, input: { status: string; progress: number; blocked_reason: string | null; submission_note: string | null }) =>
    request<AssignmentMemberRow[]>('assignment_members', `?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(input),
    }),
  listNotifications: () => request<WorkspaceNotification[]>('notifications', '?select=*&order=created_at.desc&limit=50'),
  markNotificationRead: (id: string) => request('notifications', `?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_read: true, read_at: new Date().toISOString() }),
  }),
  markAllNotificationsRead: async () => {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) throw new Error('Please sign in to continue.');
    return request('notifications', `?recipient_id=eq.${encodeURIComponent(userId)}&is_read=eq.false`, {
      method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_read: true, read_at: new Date().toISOString() }),
    });
  },
  listActivity: () => request<ActivityLog[]>('admin_activity_logs', '?select=*&order=created_at.desc&limit=100'),
  linkMemberAccount: (memberId: string, email: string) => request<string>('rpc/admin_link_member_account', '', {
    method: 'POST', body: JSON.stringify({ p_member_id: memberId, p_email: email.trim().toLowerCase() }),
  }),
  getLinkedMember: async (userId: string) => {
    const rows = await request<Array<{ member_id: string; team_member: { id: string; display_name: string } | null }>>(
      'member_accounts',
      `?select=member_id,team_member:team_members(id,display_name)&auth_user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return rows[0]?.team_member || null;
  },
};

export function subscribeToTableChanges(
  table: string,
  filter: string | undefined,
  onChange: () => void,
) {
  let socket: WebSocket | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let ref = 1;

  const connect = async () => {
    if (stopped || !baseUrl || typeof WebSocket === 'undefined') return;
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;
    if (!token || stopped) return;
    const host = new URL(baseUrl).host;
    socket = new WebSocket(`wss://${host}/realtime/v1/websocket?apikey=${encodeURIComponent(apiKey)}&vsn=1.0.0`);
    socket.onopen = () => {
      socket?.send(JSON.stringify({
        topic: `realtime:public:${table}:${crypto.randomUUID()}`,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: '' },
            postgres_changes: [{ event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }],
          },
          access_token: token,
        },
        ref: String(ref++),
      }));
      heartbeat = setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }));
        }
      }, 25000);
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data));
        if (payload.event === 'postgres_changes' || payload.event === 'INSERT' || payload.event === 'UPDATE') onChange();
      } catch { /* Ignore malformed frames. */ }
    };
    socket.onclose = () => {
      if (heartbeat) clearInterval(heartbeat);
      if (!stopped) reconnect = setTimeout(() => void connect(), 5000);
    };
    socket.onerror = () => socket?.close();
  };
  void connect();
  return () => {
    stopped = true;
    if (heartbeat) clearInterval(heartbeat);
    if (reconnect) clearTimeout(reconnect);
    socket?.close();
  };
}
