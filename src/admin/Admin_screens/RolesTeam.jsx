import React, { useState, useEffect } from 'react';
import { Plus, Check, X, UserCheck, Lock } from 'lucide-react';
import { ROLES } from '../data/adminStore';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

const PERMISSION_MATRIX = [
  { module: 'Dashboard', superAdmin: 'Full Access', admin: 'Full Access', counsellor: 'Counsellor View', editor: 'Read Only' },
  { module: 'Universities & UGC-DEB', superAdmin: 'Full Access', admin: 'Full + Verify', counsellor: 'Read Only', editor: 'Edit & Draft' },
  { module: 'Courses & Programmes', superAdmin: 'Full Access', admin: 'Full + Fee Verify', counsellor: 'Read Only', editor: 'Edit & Draft' },
  { module: 'Content & Notices', superAdmin: 'Full Access', admin: 'Full + Publish', counsellor: 'No Access', editor: 'Full + Publish' },
  { module: 'Student Enquiries', superAdmin: 'Full Access', admin: 'Full Access', counsellor: 'Assigned', editor: 'Flag Only' },
  { module: 'Student Reviews', superAdmin: 'Full Access', admin: 'Approve + Reply', counsellor: 'Read Only', editor: 'Moderate Only' },
  { module: 'CRM & Lead Pipeline', superAdmin: 'Full Access', admin: 'Full + Reassign', counsellor: 'Assigned Leads', editor: 'No Access' },
  { module: 'Counsellor Management', superAdmin: 'Full Access', admin: 'Full Access', counsellor: 'No Access', editor: 'No Access' },
  { module: 'Reports & Exports', superAdmin: 'Full Access', admin: 'All Exports', counsellor: 'Own Activity', editor: 'Campaigns Only' },
  { module: 'Roles & Team (RBAC)', superAdmin: 'Full Access', admin: 'Create Non-Super Admin', counsellor: 'No Access', editor: 'No Access' },
];

export default function RolesTeam({
  members = [],
  universities = [],
  userRole = '',
  currentUserEmail = '',
  onToggleMemberActive,
  onChangeMemberRole,
  onAddMember,
}) {
  const isSuperAdmin = ['Super Admin', 'SUPER_ADMIN'].includes(userRole);
  const isAdmin = isSuperAdmin || ['Admin', 'ADMIN'].includes(userRole);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMember, setNewMember] = useState({ name: '', email: '', password: '', role: ROLES[1] });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [authMembers, setAuthMembers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [assignEditorId, setAssignEditorId] = useState('');
  const [assignUniId, setAssignUniId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignMsg, setAssignMsg] = useState('');

  const loadAuthMembers = React.useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured || !supabase) return;
    const { data, error } = await supabase.rpc('get_auth_team_members');
    if (error) {
      setAssignMsg(`Failed to load editors: ${error.message || 'RPC unavailable.'}`);
      return;
    }
    if (Array.isArray(data)) {
      setAuthMembers(
        data.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          active: u.status === 'Active',
          lastLogin: u.last_login,
        }))
      );
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !isAdmin) return;
    loadAuthMembers();
    setAssignLoading(true);
    supabase
      .from('editor_university_assignments')
      .select('id, user_id, university_id, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && Array.isArray(data)) setAssignments(data);
        else if (error) setAssignMsg(error.message || 'Failed to load assignments.');
        setAssignLoading(false);
      });
  }, [isAdmin, loadAuthMembers]);

  const editorAccounts = React.useMemo(
    () => authMembers.filter((m) => /editor/i.test(m.role || '')),
    [authMembers]
  );

  const handleAssignUniversity = async (e) => {
    e.preventDefault();
    if (!isAdmin || !isSupabaseConfigured || !supabase || !assignEditorId || !assignUniId) return;
    setAssignMsg('');
    setAssignLoading(true);
    const { data, error } = await supabase
      .from('editor_university_assignments')
      .insert({ user_id: assignEditorId, university_id: Number(assignUniId) })
      .select('id, user_id, university_id, created_at')
      .single();
    setAssignLoading(false);
    if (error) {
      setAssignMsg(error.message || 'Failed to assign university.');
      return;
    }
    setAssignments((prev) => [data, ...prev]);
    setAssignMsg('University assigned.');
  };

  const handleRemoveAssignment = async (id) => {
    if (!isAdmin || !isSupabaseConfigured || !supabase) return;
    setAssignMsg('');
    const { error } = await supabase.from('editor_university_assignments').delete().eq('id', id);
    if (error) {
      setAssignMsg(error.message || 'Failed to remove assignment.');
      return;
    }
    setAssignments((prev) => prev.filter((a) => a.id !== id));
  };

  const displayedMembers = React.useMemo(() => {
    if (authMembers.length === 0) return members;
    const authEmails = new Set(authMembers.map((u) => (u.email || '').toLowerCase()));
    const remainingLocal = members.filter((m) => !authEmails.has((m.email || '').toLowerCase()));
    return [...authMembers, ...remainingLocal];
  }, [authMembers, members]);

  const toggleActive = async (member) => {
    setAssignMsg('');
    const res = await onToggleMemberActive?.(member.id, member.email);
    if (res?.error) {
      setAssignMsg(res.error);
      return;
    }
    await loadAuthMembers();
  };

  const changeRole = async (member, role) => {
    setAssignMsg('');
    const res = await onChangeMemberRole?.(member.id, role, member.email);
    if (res?.error) {
      setAssignMsg(res.error);
      return;
    }
    await loadAuthMembers();
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (
      !newMember.name.trim() ||
      !newMember.email.trim() ||
      newMember.password.length < 8 ||
      !/[A-Za-z]/.test(newMember.password) ||
      !/\d/.test(newMember.password)
    ) {
      setCreateError('Name, valid email, and password (min 8 chars with letters and numbers) are required.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setCreateError('Supabase is not configured.');
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-admin-user', {
        body: {
          name: newMember.name.trim(),
          email: newMember.email.trim().toLowerCase(),
          password: newMember.password,
          role: newMember.role,
        },
      });
      if (error || data?.error) {
        let msg = data?.error || error?.message || 'Failed to create login.';
        if (error?.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) msg = errBody.error;
          } catch { /* ignore */ }
        }
        setCreateError(msg);
        return;
      }
      onAddMember?.({
        id: data?.member_code || `TM-${members.length + 1}`,
        name: newMember.name.trim(),
        email: newMember.email.trim().toLowerCase(),
        role: newMember.role,
        active: true,
        lastLogin: 'Created (MFA Pending)',
      });
      await loadAuthMembers();
      setNewMember({ name: '', email: '', password: '', role: ROLES[1] });
      setShowAddModal(false);
    } catch (err) {
      setCreateError(err?.message || 'Unexpected error creating login.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">Roles & Team Management</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Enforce clear role boundaries across admins, counsellors, and digital/content editors.
          </p>
        </div>
      </div>

      {/* User & Role Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#121943]" />
          <h2 className="text-[14px] font-bold text-[#111842]">Team Members ({displayedMembers.length})</h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setShowAddModal(true);
              }}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111842] text-white text-[12px] font-semibold hover:bg-[#1b245e] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Team Login
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="p-3.5">Member</th>
                <th className="p-3.5">Primary Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedMembers.map((m) => {
                const isSelf = Boolean(currentUserEmail) && (m.email || '').toLowerCase() === currentUserEmail.toLowerCase();
                const targetPrivileged = ['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(m.role);
                const canModifyTarget = !isSelf && (isSuperAdmin || !targetPrivileged);
                return (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="p-3.5">
                    <p className="font-bold text-[#111842]">{m.name}{isSelf ? ' (You)' : ''}</p>
                    <p className="text-[11px] text-slate-500">{m.email}</p>
                  </td>
                  <td className="p-3.5">
                    <select
                      value={m.role}
                      disabled={!canModifyTarget}
                      onChange={(e) => changeRole(m, e.target.value)}
                      className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {ROLES.filter((r) => isSuperAdmin || r === m.role || !['Super Admin', 'Admin'].includes(r)).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      disabled={!canModifyTarget}
                      onClick={() => toggleActive(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        m.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {m.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="p-3.5 text-[12px] text-slate-500">{m.lastLogin}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor University Assignments (Admin / Super Admin only) */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-bold text-[#111842]">Editor University Assignments</h2>
              <p className="text-[12px] text-slate-500">Restrict Editors to specific universities via Supabase RLS.</p>
            </div>
            {assignMsg && <span className="text-[12px] font-semibold text-[#121943]">{assignMsg}</span>}
          </div>
          <form onSubmit={handleAssignUniversity} className="p-4 border-b border-slate-100 flex flex-wrap gap-2.5 items-center">
            <select
              value={assignEditorId}
              onChange={(e) => setAssignEditorId(e.target.value)}
              className="text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white min-w-[220px]"
            >
              <option value="">Select Editor...</option>
              {editorAccounts.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.name} ({ed.email})
                </option>
              ))}
            </select>
            <select
              value={assignUniId}
              onChange={(e) => setAssignUniId(e.target.value)}
              className="text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white min-w-[220px]"
            >
              <option value="">Select University...</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={assignLoading || !assignEditorId || !assignUniId}
              className="px-4 py-2 bg-[#121943] text-white text-[12px] font-semibold rounded-lg disabled:opacity-40"
            >
              {assignLoading ? 'Saving...' : 'Assign'}
            </button>
          </form>
          <div className="divide-y divide-slate-100">
            {assignLoading && assignments.length === 0 ? (
              <p className="p-4 text-[12.5px] text-slate-500">Loading assignments...</p>
            ) : assignments.length === 0 ? (
              <p className="p-4 text-[12.5px] text-slate-500">No university assignments yet.</p>
            ) : (
              assignments.map((a) => {
                const ed = authMembers.find((m) => m.id === a.user_id);
                const uni = universities.find((u) => Number(u.id) === Number(a.university_id));
                return (
                  <div key={a.id} className="px-5 py-3 flex items-center justify-between text-[12.5px]">
                    <div>
                      <span className="font-semibold text-[#111842]">{ed?.name || a.user_id}</span>
                      <span className="text-slate-400 mx-2">→</span>
                      <span className="font-medium text-slate-700">{uni?.name || `University #${a.university_id}`}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAssignment(a.id)}
                      className="text-rose-600 hover:text-rose-800 text-[12px] font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Permission Matrix View */}
      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#F59E0B]" />
          <h2 className="text-[14px] font-bold text-[#111842]">Role Permission Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="p-3.5">Module / Screen</th>
                <th className="p-3.5">Super Admin</th>
                <th className="p-3.5">Admin</th>
                <th className="p-3.5">Counsellor</th>
                <th className="p-3.5">Digital / Content Editor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.module}>
                  <td className="p-3.5 font-semibold text-[#111842]">{row.module}</td>
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      <Check className="w-3 h-3" /> {row.superAdmin}
                    </span>
                  </td>
                  <td className="p-3.5">
                    {row.admin === 'No Access' ? (
                      <span className="text-[12px] text-slate-400">{row.admin}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        <Check className="w-3 h-3" /> {row.admin}
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-[12px] text-slate-700">{row.counsellor}</td>
                  <td className="p-3.5 text-[12px] text-slate-700">{row.editor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleAddMember}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#111842]">Add Team Member</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                required
                placeholder="Full Name *"
                value={newMember.name}
                onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                required
                type="email"
                placeholder="Work Email *"
                value={newMember.email}
                onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                required
                minLength={8}
                type="password"
                placeholder="Temporary Password * (min 8 chars)"
                value={newMember.password}
                onChange={(e) => setNewMember({ ...newMember, password: e.target.value })}
                className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2"
              />
              {createError && (
                <p className="text-[12px] text-rose-600 font-medium">{createError}</p>
              )}
              <select
                value={newMember.role}
                onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white"
              >
                {ROLES.filter((r) => isSuperAdmin || r !== 'Super Admin').map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-[12px] font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 bg-[#121943] text-white text-[12px] font-semibold rounded-lg disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Invite Member'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

