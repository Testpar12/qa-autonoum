import { useState, useEffect } from 'react';
import { usersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CreateUserModal } from '../components/team/CreateUserModal';
import { Modal } from '../components/common/Modal';
import type { User } from '../types';

export function TeamPage() {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    
    // Confirmation Modal State
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<string | null>(null);

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        try {
            const data = await usersApi.getAll();
            setUsers(data);
        } catch (err) {
            setError('Failed to load team members');
        } finally {
            setLoading(false);
        }
    };

    const handleRoleChange = async (userId: string, newRole: string) => {
        try {
            await usersApi.updateRole(userId, newRole);
            setUsers(users.map(u => u._id === userId ? { ...u, role: newRole as any } : u));
        } catch (err: any) {
            alert(err.response?.data?.error || "Failed to update role");
        }
    };

    const confirmDeleteUser = async (userId: string) => {
        try {
            await usersApi.delete(userId);
            setUsers(users.filter(u => u._id !== userId));
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || "Failed to delete user");
        }
    };

    const handleDeleteClick = (userId: string) => {
        setUserToDelete(userId);
        setIsConfirmModalOpen(true);
    };

    const canEditRole = currentUser?.role === 'system_admin' || currentUser?.role === 'pm';

    const roleColors: Record<string, string> = {
        system_admin: "text-purple-400 bg-purple-400/10",
        pm: "text-yellow-400 bg-yellow-400/10",
        developer_tl: "text-blue-400 bg-blue-400/10",
        qa_tl: "text-green-400 bg-green-400/10",
        developer: "text-blue-300 bg-blue-400/5",
        qa: "text-green-300 bg-green-400/5",
    };

    const showActions = currentUser?.role !== 'developer' && currentUser?.role !== 'qa';

    if (loading) return <div className="p-8 text-center text-gray-600">Loading team...</div>;
    if (error) return <div className="p-8 text-center text-red-400">{error}</div>;

    return (
        <div className="p-8 max-w-6xl mx-auto">
            <header className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">Team Members</h1>
                    <p className="text-gray-600">Manage your organization's users and roles.</p>
                </div>
                {currentUser?.role === 'system_admin' && (
                    <button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="flex items-center gap-2 bg-blue hover:bg-blue-dark text-white px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-all shadow-premium active:scale-95 shadow-blue/20"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Member
                    </button>
                )}
            </header>

            <div className="bg-surface-card rounded-xl border border-border overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-surface-dark border-b border-border">
                        <tr>
                            <th className="px-6 py-4 text-xs font-medium text-gray-300 uppercase tracking-wider">Name</th>
                            <th className="px-6 py-4 text-xs font-medium text-gray-300 uppercase tracking-wider">Role</th>
                            <th className="px-6 py-4 text-xs font-medium text-gray-300 uppercase tracking-wider">Email</th>
                            {showActions && (
                                <th className="px-6 py-4 text-xs font-medium text-right text-gray-300 uppercase tracking-wider">Actions</th>
                            )}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {users.map((user) => (
                            <tr key={user._id} className="hover:bg-surface-hover transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-surface-dark flex items-center justify-center text-xs font-bold text-white">
                                            {user.name.charAt(0)}
                                        </div>
                                        <div className="font-medium text-gray-900">{user.name}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {(canEditRole && user._id !== currentUser?._id && (user.role !== 'system_admin' || currentUser?.role === 'system_admin')) ? (
                                        <select
                                            value={user.role}
                                            onChange={(e) => handleRoleChange(user._id, e.target.value)}
                                            className="bg-white border border-gray-300 text-gray-900 text-xs rounded px-2 py-1 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        >
                                            <option value="system_admin">System Admin</option>
                                            <option value="pm">Project Manager</option>
                                            <option value="developer_tl">Developer TL</option>
                                            <option value="qa_tl">QA TL</option>
                                            <option value="developer">Developer</option>
                                            <option value="qa">QA</option>
                                        </select>
                                    ) : (
                                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium capitalize ${roleColors[user.role] || "text-gray-600 bg-gray-700"}`}>
                                            {user.role?.replace("_", " ") || user.role}
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-gray-600 text-sm">
                                    {user.email}
                                </td>
                                {showActions && (
                                    <td className="px-6 py-4 text-right">
                                        {currentUser?.role === 'system_admin' && user._id !== currentUser?._id && (
                                            <button
                                                onClick={() => handleDeleteClick(user._id)}
                                                className="text-red-400 hover:text-red-600 text-sm font-medium transition-colors"
                                                title="Delete User"
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {isCreateModalOpen && (
                <CreateUserModal
                    onClose={() => setIsCreateModalOpen(false)}
                    onCreated={() => {
                        setIsCreateModalOpen(false);
                        loadUsers();
                    }}
                />
            )}

            <Modal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                onConfirm={() => userToDelete && confirmDeleteUser(userToDelete)}
                title="Delete User"
                message="Are you sure you want to delete this user? This action cannot be undone and they will lose all access to their projects."
                confirmLabel="Delete User"
                variant="danger"
            />
        </div>
    );
}
