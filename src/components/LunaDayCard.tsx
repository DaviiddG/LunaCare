import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { preferences } from '../lib/demo';
import { lunaDay, type SummaryKind } from '../lib/lunaDay';

export function LunaDayCard({ babyId, name, kind }: { babyId?: string; name?: string; kind: SummaryKind }) {
    const [summary, setSummary] = useState<{ id: string; text: string }>();
    const [avatar, setAvatar] = useState(() => preferences.getItem('luna_icon') || '/luna-avatar.png');

    useEffect(() => {
        if (!babyId) return;
        let version = 0;
        const refresh = async () => {
            const request = ++version;
            const text = await lunaDay(babyId, kind).catch(() => 'No pude consultar los registros de hoy.');
            if (version === request) setSummary({ id: babyId, text });
        };
        const updateAvatar = () => setAvatar(preferences.getItem('luna_icon') || '/luna-avatar.png');
        void refresh();
        window.addEventListener('luna-action-completed', refresh);
        window.addEventListener('luna-settings-updated', updateAvatar);
        return () => {
            version++;
            window.removeEventListener('luna-action-completed', refresh);
            window.removeEventListener('luna-settings-updated', updateAvatar);
        };
    }, [babyId, kind]);

    return (
        <Link to="/history" aria-label="Ver historial" className="mb-4 flex items-center gap-3 rounded-2xl bg-[var(--wash)] px-4 py-3 transition-colors hover:text-[var(--accent)]">
            <img src={avatar} alt="Luna" className="size-11 shrink-0 rounded-full object-cover" />
            <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#6854c6] dark:text-violet-300">Hoy{ name && ` con ${name}` }</p>
                <p className="mt-1 break-words text-sm font-semibold leading-relaxed" aria-live="polite">
                    {babyId && summary?.id === babyId ? summary.text : 'Consultando la bitácora…'}
                </p>
            </div>
            <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-slate-500 dark:text-slate-300" />
        </Link>
    );
}
