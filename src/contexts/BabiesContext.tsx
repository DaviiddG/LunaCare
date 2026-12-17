import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { BabiesContext } from '../hooks/useBabies';
import { dbHelpers } from '../lib/db';
import { isDemo, preferences, selectedBabyKey } from '../lib/demo';
import { dataKey } from '../lib/demoDb';
import { useAuth } from '../hooks/useAuth';

export interface Baby {
    id: string;
    name: string;
    birth_date: string;
    weight: number;
    height: number;
    gender: string;
    avatar_url: string;
    user_id: string;
    created_at?: string;
}

export function BabiesProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const [babies, setBabies] = useState<Baby[]>([]);
    const [selectedBaby, setSelectedBaby] = useState<Baby | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchBabies = useCallback(async () => {
        if (!user) return;
        try {
            const { data, error: loadError } = await dbHelpers.getAllBabyProfiles(user.id);
            if (loadError || !data) {
                setError(loadError?.code === 'LOCAL' ? loadError.message : 'No pudimos cargar los perfiles. Revisa tu conexión y vuelve a intentarlo.');
                return;
            }
            const savedId = sessionStorage.getItem(selectedBabyKey);
            setError(null);
            setBabies(data);
            setSelectedBaby(prev => data.find((b: Baby) => b.id === (prev?.id ?? savedId)) ?? data[0] ?? null);
        } catch {
            setError('No pudimos cargar los perfiles. Vuelve a intentarlo.');
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (user) fetchBabies();

        const handleRefresh = () => {
            if (user) fetchBabies();
        };

        const onStorage = (event: StorageEvent) => {
            if (preferences.matches(event, dataKey)) handleRefresh();
        };
        window.addEventListener('luna-action-completed', handleRefresh);
        if (isDemo) window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('luna-action-completed', handleRefresh);
            window.removeEventListener('storage', onStorage);
        };
    }, [user, fetchBabies]);

    // Persist selected baby ID to sessionStorage whenever it changes
    useEffect(() => {
        if (selectedBaby?.id) {
            sessionStorage.setItem(selectedBabyKey, selectedBaby.id);
        }
    }, [selectedBaby?.id]);

    return (
        <BabiesContext.Provider value={{ babies, selectedBaby, setSelectedBaby, fetchBabies, loading, error }}>
            {children}
        </BabiesContext.Provider>
    );
}
