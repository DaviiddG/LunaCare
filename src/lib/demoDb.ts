import { PostgrestError } from '@supabase/supabase-js';
import { format, subDays, subMinutes, subMonths } from 'date-fns';
import type { RemoteDatabase } from './db';
import { demoUserId, isDemo, isLocal, preferences } from './demo.ts';

type Table = 'diet' | 'sleep' | 'diaper' | 'solids' | 'medicine' | 'growth'
    | 'temperature' | 'activity' | 'conversation' | 'chat';
type Row = { id: string; created_at: string; user_id: string; baby_id?: string };
type Profile = Parameters<RemoteDatabase['upsertBabyProfile']>[0] & Row;
type Settings = Parameters<RemoteDatabase['updateUserSettings']>[1];
type Store = {
    babies: Profile[];
    events: Record<Table, Row[]>;
    settings: Settings;
    notifications: (Row & { title: string; message: string; type: string; is_read: boolean })[];
};

export const dataKey = 'records:v1';

export function downloadLocalRecords() {
    if (!isLocal) return;
    const saved = preferences.getItem(dataKey);
    if (!saved) throw new Error('No hay datos locales.');
    const { babies, events }: Store = JSON.parse(saved);
    const exported = JSON.stringify({
        format: 'lunacare-v1', exported_at: new Date().toISOString(), babies, events,
    }, null, 2);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exported], { type: 'application/json' }));
    link.download = 'LunaCare-' + format(new Date(), 'yyyy-MM-dd') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const row = <T extends object>(input: T, when = new Date()) => ({
    ...input, id: crypto.randomUUID(), created_at: when.toISOString(), user_id: demoUserId,
});

// Seed only the demo, and only once. Timestamps and edits survive page reloads.
function initialData(now = new Date()): Store {
    const store: Store = {
        babies: [], settings: {}, notifications: [],
        events: {
            diet: [], sleep: [], diaper: [], solids: [], medicine: [], growth: [],
            temperature: [], activity: [], conversation: [], chat: [],
        },
    };
    if (isLocal) return store;

    const baby = row({
        name: 'Emilia', birth_date: format(subMonths(now, 8), 'yyyy-MM-dd'),
        gender: 'niña', height: 69, weight: 8.1, avatar_url: '',
    }, subMonths(now, 8));
    store.babies.push(baby);
    store.notifications.push(row({
        title: 'Estás en la demo',
        message: 'Prueba un registro con Emilia. Tus cambios se guardan solo en este navegador y puedes restablecerlos desde Configuración.',
        type: 'info', is_read: false,
    }, subMinutes(now, 5)));
    for (let day = 0; day < 7; day++) {
        const date = subDays(now, day);
        const record = (table: Table, minutesAgo: number, fields: object) =>
            store.events[table].push(row({ baby_id: baby.id, ...fields }, subMinutes(date, minutesAgo)));
        const sleep = (minutesAgo: number, duration: number, type: string) => record('sleep', minutesAgo, {
            start_time: subMinutes(date, minutesAgo + duration).toISOString(),
            end_time: subMinutes(date, minutesAgo).toISOString(),
            duration: String(duration), type,
        });
        record('diet', 26, { type: 'bottle_formula', amount: 120 + (day % 3) * 10, observations: '' });
        record('diaper', 58, { status: 'Mojado', observations: '' });
        sleep(82, 55 + day * 3, 'siesta');
        record('solids', 171, { foods: ['Pera', 'Avena'], amount: '3 cucharadas', observations: '' });
        record('diet', 228, { type: 'breast', amount: 15, observations: '' });
        record('diaper', 260, { status: 'Sucio', observations: '' });
        sleep(300, 65, 'siesta');
        record('diet', 395, { type: 'bottle_breastmilk', amount: 110, observations: '' });
        record('diaper', 415, { status: 'Mojado', observations: '' });
        if (day % 2) record('diaper', 485, { status: 'Mojado', observations: '' });
        sleep(585, 550 + day * 8, 'nocturno');
    }
    return store;
}

// Re-read before every operation. Serialize writes across tabs when the
// browser supports Web Locks. Never fall back to the cloud on storage errors.
async function run<T>(operation: (store: Store) => T, write = false) {
    try {
        if (!isDemo) throw new Error('El modo local no está activo.');
        const perform = () => {
            const saved = preferences.getItem(dataKey);
            const store: Store = saved === null ? initialData() : JSON.parse(saved);
            const data = operation(store);
            if (write || saved === null) preferences.setItem(dataKey, JSON.stringify(store));
            return { data, error: null };
        };
        if (globalThis.navigator?.locks && (write || preferences.getItem(dataKey) === null)) {
            return await navigator.locks.request('lunacare:' + demoUserId, perform);
        }
        return perform();
    } catch (cause) {
        const message = cause instanceof DOMException && cause.name === 'QuotaExceededError'
            ? 'Falta espacio en el navegador. Libera espacio o prueba con una foto más pequeña.'
            : 'No se pudo acceder a los datos locales. Revisa el almacenamiento del navegador.';
        return { data: null, error: new PostgrestError({ code: 'LOCAL', message, details: '', hint: '' }) };
    }
}

type Input = { user_id: string; baby_id?: string };
function append(store: Store, table: Table, input: Input) {
    if (input.user_id !== demoUserId || (input.baby_id && !store.babies.some(b => b.id === input.baby_id))) {
        throw new Error('Perfil no disponible.');
    }
    const entry = row(input);
    store.events[table].unshift(entry);
    return entry;
}

function insert(table: Table, input: Input) {
    return run(store => [append(store, table, input)], true);
}

function list(table: Table, babyId: string) {
    return run(store => store.events[table].filter(item => item.baby_id === babyId));
}

export const demoDb: RemoteDatabase = {
    insertDiet: data => insert('diet', data),
    getDiets: id => list('diet', id),
    insertSleepLog: data => insert('sleep', data),
    getSleepLogs: id => list('sleep', id),
    insertDiaper: data => insert('diaper', data),
    getDiapers: id => list('diaper', id),
    insertSolids: data => insert('solids', data),
    getSolids: id => list('solids', id),
    insertMedicine: data => insert('medicine', data),
    getMedicine: id => list('medicine', id),
    insertGrowth: data => insert('growth', data),
    getGrowth: id => list('growth', id),
    insertTemperature: data => insert('temperature', data),
    getTemperature: id => list('temperature', id),
    insertActivity: data => insert('activity', data),
    getActivity: id => list('activity', id),
    getAllBabyProfiles: id => run(store => store.babies.filter(b => b.user_id === id)),
    getBabyProfile: id => run(store => store.babies.find(b => b.user_id === id) ?? null),
    upsertBabyProfile: data => run(store => {
        if (data.user_id !== demoUserId) throw new Error('Cuenta no disponible.');
        const existing = store.babies.find(b => b.id === data.id);
        if (existing) return [Object.assign(existing, data)];
        if (data.id) throw new Error('Perfil no disponible.');
        const baby = row(data);
        store.babies.push(baby);
        return [baby];
    }, true),
    deleteBabyProfile: (id, userId) => run(store => {
        if (userId !== demoUserId) throw new Error('Cuenta no disponible.');
        store.babies = store.babies.filter(b => b.id !== id);
        for (const table of Object.keys(store.events) as Table[]) {
            store.events[table] = store.events[table].filter(item => item.baby_id !== id);
        }
        preferences.removeItem('sleep_start_' + id);
        preferences.removeItem('sleep_start_' + id + ':type');
        return null;
    }, true),
    insertChatMessage: data => insert('chat', data),
    getChatHistory: async (id, limit = 10) => {
        const result = await run(store => store.events.chat.filter(item => item.user_id === id).slice(0, limit).reverse());
        return { ...result, data: result.data ?? [] };
    },
    insertAiMessage: data => run(store => append(store, 'conversation', data), true),
    getAiConversations: async (id, limit = 50) => {
        const result = await list('conversation', id);
        return { ...result, data: (result.data ?? []).slice(0, limit).reverse() };
    },
    deleteAiConversations: id => run(store => {
        store.events.conversation = store.events.conversation.filter(item => item.baby_id !== id);
    }, true),
    getUserSettings: id => run(store => id === demoUserId ? store.settings : null),
    updateUserSettings: (id, settings) => run(store => {
        if (id !== demoUserId) throw new Error('Cuenta no disponible.');
        return [Object.assign(store.settings, settings)];
    }, true),
    getNotifications: id => run(store => store.notifications.filter(n => n.user_id === id)),
    markNotificationAsRead: id => run(store => {
        const item = store.notifications.find(n => n.id === id);
        if (item) item.is_read = true;
    }, true),
    markAllNotificationsAsRead: id => run(store => {
        for (const item of store.notifications) if (item.user_id === id) item.is_read = true;
    }, true),
    deleteAllNotifications: id => run(store => {
        store.notifications = store.notifications.filter(n => n.user_id !== id);
    }, true),
};
