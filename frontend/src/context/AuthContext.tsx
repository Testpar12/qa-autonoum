import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '../types';
import { BACKEND_URL } from '../services/api';

interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (token: string, user: User) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            const storedToken = localStorage.getItem('token');
            console.log("Auth Init: Found token?", !!storedToken);
            
            if (storedToken) {
                setToken(storedToken);
                try {
                    // Verify token and get fresh user data
                    const response = await fetch(`${BACKEND_URL}/api/auth/me`, {
                        headers: { 'Authorization': `Bearer ${storedToken}` }
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        const userData = data.user || data.data; // Handle both common patterns
                        
                        console.log("Auth Init: Success, user:", userData?.email);
                        
                        if (userData) {
                            setUser(userData);
                            localStorage.setItem('user', JSON.stringify(userData));
                        } else {
                            console.warn("Auth Init: Success but no user data in response");
                            logout();
                        }
                    } else {
                        console.warn("Auth Init: Server rejected token", response.status);
                        // Only logout if it's a 401/403 (expired/invalid)
                        if (response.status === 401 || response.status === 403) {
                            logout();
                        }
                    }
                } catch (error) {
                    console.error("Auth Init: Fetch failed", error);
                    // Don't necessarily logout on network error, but we'll stop loading
                }
            }
            setLoading(false);
        };

        initAuth();
    }, []);

    const login = (newToken: string, newUser: User) => {
        setToken(newToken);
        setUser(newUser);
        localStorage.setItem('token', newToken);
        localStorage.setItem('user', JSON.stringify(newUser));
    };

    const logout = () => {
        setToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    };

    return (
        <AuthContext.Provider value={{
            user,
            token,
            isAuthenticated: !!token,
            loading,
            login,
            logout
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
