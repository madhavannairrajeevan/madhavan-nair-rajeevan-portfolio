import React from 'react';
import type { UserProfile, UserRole } from '../../shared/types';

export function AdminUsersTab({
  users,
  newUserName,
  setNewUserName,
  newUserEmail,
  setNewUserEmail,
  newUserRole,
  setNewUserRole,
  newUserPass,
  setNewUserPass,
  onCreateUser,
  onUpdateUserRole,
}: {
  users: UserProfile[];
  newUserName: string;
  setNewUserName: (value: string) => void;
  newUserEmail: string;
  setNewUserEmail: (value: string) => void;
  newUserRole: UserRole;
  setNewUserRole: (value: UserRole) => void;
  newUserPass: string;
  setNewUserPass: (value: string) => void;
  onCreateUser: (e: React.FormEvent) => void;
  onUpdateUserRole: (target: UserProfile, role: UserRole) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">
          Users &amp; Role-Based Access Control
        </h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Assign least-privilege office roles. Self-escalation is blocked on the server.
        </p>
      </div>

      <form
        onSubmit={onCreateUser}
        className="grid gap-4 border border-[#E5E0D5] bg-white p-6 sm:grid-cols-5 sm:items-end"
      >
        <div>
          <label htmlFor="nu-name" className="block text-xs font-medium text-[#14212B]">
            Display Name
          </label>
          <input
            id="nu-name"
            type="text"
            required
            value={newUserName}
            onChange={(e) => setNewUserName(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="nu-email" className="block text-xs font-medium text-[#14212B]">
            Email
          </label>
          <input
            id="nu-email"
            type="email"
            required
            value={newUserEmail}
            onChange={(e) => setNewUserEmail(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="nu-role" className="block text-xs font-medium text-[#14212B]">
            Role
          </label>
          <select
            id="nu-role"
            value={newUserRole}
            onChange={(e) => setNewUserRole(e.target.value as UserRole)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          >
            <option value="editor">Editor</option>
            <option value="publisher">Publisher</option>
            <option value="pa_coordinator">PA / Meeting Coordinator</option>
            <option value="vc_viewer">VC Viewer / Approver</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        <div>
          <label htmlFor="nu-pass" className="block text-xs font-medium text-[#14212B]">
            Initial Password
          </label>
          <input
            id="nu-pass"
            type="password"
            required
            minLength={8}
            value={newUserPass}
            onChange={(e) => setNewUserPass(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="bg-[#0F5C5E] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0B4648]"
        >
          Add Staff Account
        </button>
      </form>

      <div className="border border-[#E5E0D5] bg-white">
        <div className="divide-y divide-[#E5E0D5]">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm"
            >
              <div>
                <p className="font-medium text-[#14212B]">{u.displayName}</p>
                <p className="text-xs text-[#4A5B68]">
                  {u.email} · Status: {u.status}
                </p>
              </div>
              <select
                aria-label={`Change role for ${u.displayName}`}
                value={u.role}
                onChange={(e) => onUpdateUserRole(u, e.target.value as UserRole)}
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs"
              >
                <option value="super_admin">Super Admin</option>
                <option value="publisher">Publisher</option>
                <option value="editor">Editor</option>
                <option value="pa_coordinator">PA / Coordinator</option>
                <option value="vc_viewer">VC Viewer</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
