import type { User } from '@supabase/supabase-js';

// Mode is scoped to this tab. Reload on entry/exit so the cloud session,
// personal local data and sample family never share a database lifecycle.
const flag = 'lunacare:demo';
const mode = sessionStorage.getItem(flag);
export const isLocal = mode === 'local';
// Both device-only modes bypass Supabase and Gemini.
export const isDemo = isLocal || mode === '1';
const prefix = isLocal ? 'lunacare:local:' : 'lunacare:demo:';
export const selectedBabyKey = isDemo ? prefix + 'selectedBabyId' : 'selectedBabyId';

export function enterDemo() {
    sessionStorage.setItem(flag, '1');
    window.location.replace('/');
}

export function enterLocal() {
    sessionStorage.setItem(flag, 'local');
    window.location.replace('/');
}

export function exitDemo() {
    sessionStorage.removeItem(flag);
    window.location.replace('/login');
}

export function resetDemo() {
    if (!isDemo || isLocal) return;
    for (const key of Object.keys(localStorage)) {
        if (key.startsWith(prefix)) localStorage.removeItem(key);
    }
    sessionStorage.removeItem(selectedBabyKey);
    window.location.replace('/');
}

const scoped = (key: string) => isDemo ? prefix + key : key;
export const preferences = {
    matches: (event: StorageEvent, key: string) => event.storageArea === localStorage && (event.key === scoped(key) || event.key === null),
    getItem: (key: string) => localStorage.getItem(scoped(key)),
    setItem: (key: string, value: string) => localStorage.setItem(scoped(key), value),
    removeItem: (key: string) => localStorage.removeItem(scoped(key)),
};

export const demoUserId = isLocal ? 'local-user' : 'demo-user';
export function getDemoUser(): User {
    const name = preferences.getItem('displayName') || (isLocal ? 'Mi familia' : 'Valentina');
    return {
        id: demoUserId,
        aud: isLocal ? 'local' : 'demo',
        email: isLocal ? undefined : 'demo@lunacare.example',
        app_metadata: {},
        user_metadata: { full_name: name, first_name: name.split(' ')[0] },
        created_at: '2025-01-01T00:00:00.000Z',
    };
}

export function saveDemoName(name: string) {
    if (!isDemo) return;
    preferences.setItem('displayName', name.trim());
    window.dispatchEvent(new Event('demo-user-updated'));
}
