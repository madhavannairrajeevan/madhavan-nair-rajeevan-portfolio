import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { UserProfile, UserRole } from '../../shared/types';

export function AdminUsersTab({
  currentUser,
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
  onDeleteUser,
}: {
  currentUser: UserProfile;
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
  onDeleteUser: (target: UserProfile) => Promise<void>;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const isSuperAdmin = currentUser.role === 'super_admin';

  const handleConfirmDelete = async (target: UserProfile) => {
    setDeletingId(target.id);
    try {
      await onDeleteUser(target);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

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
          {users.map((u) => {
            const isSelf = u.id === currentUser.id;
            const isConfirming = confirmDeleteId === u.id;
            const isDeleting = deletingId === u.id;
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[#14212B]">{u.displayName}</p>
                    {isSelf && (
                      <span className="border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-0.5 text-[11px] text-[#4A5B68]">
                        Current account
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A5B68]">
                    {u.email} · Status: {u.status}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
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

                  {isSuperAdmin && !isSelf && (
                    isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleConfirmDelete(u)}
                          className="bg-[#B91C1C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs text-[#4A5B68] hover:text-[#14212B]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete staff account ${u.displayName}`}
                        onClick={() => setConfirmDeleteId(u.id)}
                        className="inline-flex items-center gap-1.5 border border-[#B91C1C]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
