import React, { useState } from 'react';
import type { Project } from '../../types';
import { projectsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../common/Modal';

interface ProjectMembersProps {
    project: Project;
    onUpdate: (updatedProject: Project) => void;
}

export function ProjectMembers({ project, onUpdate }: ProjectMembersProps) {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { user: currentUser } = useAuth();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [memberToRemove, setMemberToRemove] = useState<{id: string, name: string} | null>(null);

    const isOwner = project.owner && (
        typeof project.owner === 'string' 
            ? project.owner === currentUser?._id 
            : project.owner._id === currentUser?._id
    );
    const isAdmin = currentUser?.role === 'system_admin' || currentUser?.role === 'pm';
    const canManageMembers = isOwner || isAdmin;

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updated = await projectsApi.addMember(project._id, email);
            onUpdate(updated);
            setSuccess('Member added successfully');
            setEmail('');
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to add member');
        } finally {
            setLoading(false);
        }
    };

    const confirmRemoveMember = async () => {
        if (!memberToRemove) return;
        
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updated = await projectsApi.removeMember(project._id, memberToRemove.id);
            onUpdate(updated);
            setSuccess(`Removed ${memberToRemove.name} from the project`);
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to remove member');
        } finally {
            setLoading(false);
            setMemberToRemove(null);
        }
    };

    const handleRemoveClick = (id: string, name: string) => {
        setMemberToRemove({ id, name });
        setConfirmOpen(true);
    };

    return (
        <div className="bg-surface-card rounded-xl border border-border p-6 mt-6">
            <h2 className="text-xl font-bold text-navy mb-6">Team Members</h2>

            {/* Add Member Bar */}
            <form onSubmit={handleAddMember} className="flex gap-3 mb-6">
                <div className="flex-1">
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Invite by email (e.g. colleague@company.com)"
                        className="w-full px-4 py-2.5 bg-white border border-border rounded-lg text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-all placeholder:text-text-muted/70"
                        required
                    />
                </div>
                <button
                    type="submit"
                    disabled={loading}
                    className="px-6 py-2.5 bg-blue text-white text-sm font-medium rounded-lg hover:bg-blue-dark active:transform active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shadow-sm hover:shadow"
                >
                    {loading ? "Adding..." : "Add Member"}
                </button>
            </form>

            {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>}
            {success && <div className="mb-4 p-3 bg-green-50 text-green-600 text-sm rounded-lg border border-green-100">{success}</div>}

            {/* Member List */}
            <div className="border border-border rounded-lg overflow-hidden">
                <div className="bg-surface-dark px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">User</span>
                    <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider mr-12">Role</span>
                </div>
                <div className="divide-y divide-border bg-white">
                    {/* Owner */}
                    {project.owner && (
                        <div className="flex items-center justify-between px-4 py-3 hover:bg-surface-hover transition-colors group">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-sm border border-purple-200">
                                    {(project.owner.name || '?').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="text-sm font-medium text-navy">{project.owner?.name || 'Unknown Owner'}</div>
                                    <div className="text-xs text-text-muted">{project.owner?.email || ''}</div>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 text-xs font-medium text-purple-700 bg-purple-50 rounded-full border border-purple-100">
                                Owner
                            </span>
                        </div>
                    )}

                    {/* Members (excluding Owner) */}
                    {project.members?.filter(m => {
                        const ownerId = project.owner ? (typeof project.owner === 'string' ? project.owner : project.owner._id) : null;
                        return m._id !== ownerId;
                    }).map((member) => (
                        <div key={member._id} className="flex items-center justify-between px-4 py-3 hover:bg-surface-hover transition-colors group">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm border border-blue-100">
                                    {(member.name || '?').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="text-sm font-medium text-navy">{member?.name || 'Unknown'}</div>
                                    <div className="text-xs text-text-muted">{member?.email || ''}</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="px-2.5 py-1 text-xs font-medium text-text-secondary bg-surface rounded-full border border-border capitalize">
                                    {member?.role?.replace("_", " ") || 'Member'}
                                </span>
                                
                                {canManageMembers && member._id !== currentUser?._id && (
                                    <button
                                        onClick={() => handleRemoveClick(member._id, member.name)}
                                        disabled={loading}
                                        className="p-1.5 text-text-muted hover:text-red hover:bg-red/5 rounded-lg transition-colors"
                                        title="Remove member"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}

                    {(!project.members || project.members.length === 0) && (
                        <div className="px-4 py-8 text-center text-text-muted text-sm italic">
                            No additional members invited yet.
                        </div>
                    )}
                </div>
            </div>

            <p className="mt-4 text-xs text-text-muted text-center">
                Invited members must already have an account on the platform.
            </p>

            <Modal
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={confirmRemoveMember}
                title="Remove Member"
                message={`Are you sure you want to remove ${memberToRemove?.name} from this project? They will lose access to all test results and settings.`}
                confirmLabel="Remove Member"
                variant="danger"
            />
        </div>
    );
}
