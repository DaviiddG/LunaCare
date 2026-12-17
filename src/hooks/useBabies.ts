import { createContext, useContext } from 'react';
import type { Baby } from '../contexts/BabiesContext';

interface BabiesContextType {
    babies: Baby[];
    selectedBaby: Baby | null;
    setSelectedBaby: (baby: Baby | null) => void;
    fetchBabies: () => Promise<void>;
    loading: boolean;
    error: string | null;
}

export const BabiesContext = createContext<BabiesContextType | null>(null);

export const useBabies = () => {
    const context = useContext(BabiesContext);
    if (!context) {
        throw new Error('useBabies must be used within a BabiesProvider');
    }
    return context;
};
