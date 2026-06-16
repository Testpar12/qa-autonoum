import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usersApi } from '../services/api';

export function ProfilePage() {
    const { user, logout } = useAuth();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const handlePasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (newPassword !== confirmPassword) {
            return setError('New passwords do not match');
        }

        setLoading(true);
        try {
            await usersApi.updatePassword({ currentPassword, newPassword });
            setSuccess('Password updated successfully');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to update password');
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    return (
        <div className="p-8 max-w-2xl mx-auto">
            <h1 className="text-3xl font-bold text-gray-900 mb-8">User Profile</h1>

            <div className="bg-surface-card rounded-xl border border-border p-6 shadow-sm">
                <div className="flex items-center gap-6 mb-8">
                    <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center text-2xl font-bold text-white uppercase">
                        {user.name.charAt(0)}
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
                        <span className="inline-block px-3 py-1 bg-blue-500/10 text-blue-400 rounded-full text-xs font-medium uppercase mt-2">
                            {user.role.replace("_", " ")}
                        </span>
                    </div>
                </div>

                <div className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Email Address</label>
                        <div className="text-gray-900 text-lg">{user.email}</div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">User ID</label>
                        <div className="font-mono text-sm text-gray-600">{user._id}</div>
                    </div>

                    <div className="pt-6 border-t border-border">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Change Password</h3>
                        <form onSubmit={handlePasswordUpdate} className="space-y-4">
                            {error && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{error}</div>}
                            {success && <div className="text-green-600 text-sm bg-green-50 p-2 rounded">{success}</div>}
                            
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Current Password</label>
                                <input
                                    type="password"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:border-blue focus:ring-1 focus:ring-blue bg-white text-gray-900"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">New Password</label>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:border-blue focus:ring-1 focus:ring-blue bg-white text-gray-900"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Confirm New Password</label>
                                <input
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:border-blue focus:ring-1 focus:ring-blue bg-white text-gray-900"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-2 bg-blue text-white rounded-lg hover:bg-blue-dark transition-colors font-medium disabled:opacity-50"
                            >
                                {loading ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>
                </div>

                <div className="mt-8 pt-8 border-t border-border">
                    <button
                        onClick={logout}
                        className="px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors font-medium"
                    >
                        Sign Out
                    </button>
                </div>
            </div>
        </div>
    );
}
