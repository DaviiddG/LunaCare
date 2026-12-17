import { isSameDay, format } from 'date-fns';
import { dbHelpers } from './db';
import { activities, formatMinutes, sleepMinutesOn, isNursing, type Journal } from './journal';
import { describeLast, describeWeek } from './lunaAnswers';
import { preferences } from './demo';

export type SummaryKind = 'sleep' | 'diet' | 'bottle' | 'diapers' | 'solids' | 'feeding' | 'day';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const time = (date: string) => format(new Date(date), 'HH:mm');

export async function lunaDay(babyId: string, kind: SummaryKind, day = new Date()) {
    const onDay = (entry: { created_at: string }) => isSameDay(new Date(entry.created_at), day);
    const tasks: Promise<string>[] = [];
    // Reuse a single diet query for breast and bottle feeds. Don’t send logs to the AI provider.
    if (kind === 'sleep' || kind === 'day') {
        tasks.push(dbHelpers.getSleepLogs(babyId).then(({ data, error }) => {
            if (error || !data) return 'No pude consultar el sueño.';
            const minutes = sleepMinutesOn(data, day);
            if (!minutes) return 'Sin sueño registrado.';
            return `${formatMinutes(minutes)} de sueño registrado.`;
        }));
    }
    if (['day', 'diet', 'bottle', 'feeding'].includes(kind)) {
        tasks.push(dbHelpers.getDiets(babyId).then(({ data, error }) => {
            if (error || !data) return 'No pude consultar las tomas.';
            const feeds = data.filter(onDay);
            const lines: string[] = [];
            if (kind !== 'bottle') {
                const breast = feeds.filter(f => isNursing(f.type));
                const minutes = breast.reduce((total, f) => total + (Number(f.amount) || 0), 0);
                lines.push(breast.length
                    ? `${plural(breast.length, 'toma', 'tomas')} de pecho · ${formatMinutes(minutes)}.`
                    : 'Sin tomas de pecho registradas.');
            }
            if (kind !== 'diet') {
                const bottles = feeds.filter(f => !isNursing(f.type));
                const ml = bottles.reduce((total, f) => total + (Number(f.amount) || 0), 0);
                lines.push(bottles.length
                    ? `${plural(bottles.length, 'biberón', 'biberones')} · ${ml} ml en total.`
                    : 'Sin biberones registrados.');
            }
            return lines.join('\n');
        }));
    }
    if (kind === 'diapers' || kind === 'day') {
        tasks.push(dbHelpers.getDiapers(babyId).then(({ data, error }) => {
            if (error || !data) return 'No pude consultar los pañales.';
            const diapers = data.filter(onDay);
            return diapers.length
                ? `${plural(diapers.length, 'cambio', 'cambios')} de pañal · Último a las ${time(diapers[0].created_at)}.`
                : 'Sin cambios de pañal registrados.';
        }));
    }
    if (kind === 'solids' || kind === 'day' || kind === 'feeding') {
        tasks.push(dbHelpers.getSolids(babyId).then(({ data, error }) => {
            if (error || !data) return 'No pude consultar los sólidos.';
            const solids = data.filter(onDay);
            const foods = [...new Set(solids.flatMap(s => Array.isArray(s.foods) ? s.foods : []))];
            return solids.length
                ? `${plural(solids.length, 'comida', 'comidas')} con sólidos${foods.length ? ' · ' + foods.slice(0, 6).join(', ') : ''}.`
                : 'Sin sólidos registrados.';
        }));
    }
    return (await Promise.all(tasks)).join('\n');
}

async function readJournal(babyId: string): Promise<Journal> {
    const [sleep, feeds, diapers, solids] = await Promise.all([dbHelpers.getSleepLogs(babyId), dbHelpers.getDiets(babyId),
        dbHelpers.getDiapers(babyId), dbHelpers.getSolids(babyId)]);
    if (sleep.error || feeds.error || diapers.error || solids.error) throw new Error('No pude consultar la bitácora.');
    return { sleeps: sleep.data ?? [], feeds: feeds.data ?? [], changes: diapers.data ?? [], meals: solids.data ?? [] };
}

export async function lunaLast(babyId: string, kind: SummaryKind, now = new Date()) {
    return describeLast(activities(await readJournal(babyId)), kind, now, preferences.getItem('sleep_start_' + babyId));
}

export async function lunaWeek(babyId: string, kind: SummaryKind, now = new Date()) {
    const journal = await readJournal(babyId);
    return describeWeek(journal, activities(journal), kind, now);
}
