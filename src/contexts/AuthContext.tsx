import { useEffect, useState } from 'react';
import { AuthContext } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { getDemoUser, isDemo, selectedBabyKey } from '../lib/demo';
import type { User } from '@supabase/supabase-js';

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(() => isDemo ? getDemoUser() : null);
    const [isLoading, setIsLoading] = useState(!isDemo);

    useEffect(() => {
        if (isDemo) {
            const refresh = () => setUser(getDemoUser());
            window.addEventListener('demo-user-updated', refresh);
            return () => window.removeEventListener('demo-user-updated', refresh);
        }

        // INITIAL_SESSION also covers restoring an existing login.
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            setUser(session?.user ?? null);
            setIsLoading(false);
            if (event === 'SIGNED_OUT') {
                sessionStorage.removeItem(selectedBabyKey);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    return (
        <AuthContext.Provider value={{ user, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
};


