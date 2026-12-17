import { format, isSameDay, startOfDay, subDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { completeDayAverage, diaryStart, formatMinutes, names, reportDays, since, type Activity, type Day, type Journal, type Kind } from './journal.ts';
import type { SummaryKind } from './lunaDay';

// Everything here is worked out on the device. No text or record leaves the browser.
const groups: Record<SummaryKind, readonly Kind[]> = {
    sleep: ['sleep'], diet: ['diet'], bottle: ['bottle'], diapers: ['diapers'], solids: ['solids'],
    feeding: ['diet', 'bottle', 'solids'], day: ['sleep', 'diet', 'bottle', 'diapers', 'solids'],
};
const topics: Record<SummaryKind, string> = {
    sleep: 'sueño', diet: 'lactancia', bottle: 'biberón', diapers: 'pañal', solids: 'sólidos', feeding: 'comidas', day: 'cuidados',
};
const decimal = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

function moment(time: number, now: Date) {
    const clock = format(time, 'HH:mm');
    if (isSameDay(time, now)) return 'hoy a las ' + clock;
    if (isSameDay(time, subDays(now, 1))) return 'ayer a las ' + clock;
    return format(time, "'el' d 'de' MMMM 'a las' HH:mm", { locale: es });
}

export function describeLast(items: Activity[], kind: SummaryKind, now: Date, sleepingSince: string | null = null) {
    const started = sleepingSince ? Date.parse(sleepingSince) : NaN;
    if ((kind === 'sleep' || kind === 'day') && started <= now.getTime()) {
        const minutes = Math.floor((now.getTime() - started) / 60000);
        return 'Está durmiendo desde las ' + format(started, 'HH:mm') + (minutes ? ', hace ' + formatMinutes(minutes) : '') + '.';
    }
    const last = items.find(item => groups[kind].includes(item.kind) && item.time <= now.getTime());
    if (!last) return 'Todavía no hay registros de ' + topics[kind] + '.';
    const ago = since(last.time, now.getTime()).toLowerCase();
    if (last.kind === 'sleep') return 'Se despertó ' + moment(last.time, now) + ' (' + ago + '), después de dormir ' + last.detail + '.';
    return 'El último registro de ' + names[last.kind].toLowerCase() + ' fue ' + moment(last.time, now) + ' (' + ago + ')' + (last.detail ? ' · ' + last.detail : '') + '.';
}

export function describeWeek(journal: Journal, items: Activity[], kind: SummaryKind, now: Date) {
    const days = reportDays(startOfDay(subDays(now, 6)), now, now, journal, items);
    const start = diaryStart(journal, items);
    const line = (title: string, value: (day: Day) => number, show: (amount: number) => string) => {
        const total = days.reduce((sum, day) => sum + value(day), 0);
        if (!total) return title + ': sin registros.';
        const average = completeDayAverage(days, now, start, value);
        return title + ': ' + show(total) + (average === null ? '' : ' · promedio de ' + show(average) + ' por día completo') + '.';
    };
    const count = (amount: number) => decimal.format(amount);
    const sleep = kind === 'sleep' || kind === 'day';
    const all = kind === 'feeding' || kind === 'day';
    return [
        sleep && line('Sueño', day => day.sleep, minutes => formatMinutes(Math.round(minutes))),
        kind === 'diet' && line('Lactancia', day => day.diet, count),
        kind === 'bottle' && line('Biberones', day => day.bottle, count),
        all && line('Tomas', day => day.diet + day.bottle, count),
        (all || kind === 'solids') && line('Sólidos', day => day.solids, count),
        (kind === 'diapers' || kind === 'day') && line('Pañales', day => day.diapers, count),
    ].filter(Boolean).join('\n');
}

type Idea = { id: string; when: RegExp; text: (name: string) => string };
const ideas: Idea[] = [
    { id: 'cuento', when: /\b(cuento|historia)\b/, text: name =>
        `La luna buscaba dónde dormir. Preguntó al río, pero el río cantaba. Preguntó al viento, pero el viento corría. Entonces vio la ventana de ${name}, quieta y tibia, y se acurrucó en el borde. «Aquí sí», susurró. Y las dos cerraron los ojos a la vez.` },
    { id: 'viaje', when: /\b(maleta|equipaje|viaj\w*|vuelo|avion|carretera)\b/, text: name =>
        `Para preparar el viaje de ${name}, arma la maleta por cuidados:\n• Sueño: pijama, su manta de siempre y algo para oscurecer el cuarto\n• Comidas: lo que usa en un día normal, más una ración de reserva\n• Pañales: los de un día completo a mano y el resto en la maleta\n• Una muda en el bolso que va contigo\n• Sus documentos y los teléfonos de contacto` },
    { id: 'paseo', when: /\b(panalera|paseo|parque|salida|salir|llevo|llevar)\b/, text: name =>
        `Para salir con ${name}, revisa estas cinco cosas:\n• Pañales de sobra, toallitas y una bolsa para los usados\n• Una muda completa y una capa extra\n• Lo que vaya a comer o tomar durante la salida\n• Una manta ligera y su objeto favorito\n• Un vistazo al clima en la pantalla de inicio` },
    { id: 'rutina', when: /\b(rutina|acostar\w*|antes de dormir)\b/, text: name =>
        `Una rutina corta y siempre en el mismo orden suele ser fácil de sostener. Por ejemplo, con ${name}: luz baja, cambio de pañal y pijama, una canción o un cuento breve, y a la cuna. Anota la hora unos días y en Reportes verás qué horario se repite.` },
    { id: 'turnos', when: /\b(turnos?|abuel[oa]s?|niner[oa]|cuidador\w*|pareja|repartir\w*)\b/, text: name =>
        `Para pasar el turno con ${name}, basta con contar tres datos: la última comida, el último pañal y a qué hora se despertó. Los tienes juntos en «Resumen de hoy». Si alguien más anota, acuerden registrar cada cuidado en el momento.` },
    { id: 'juego', when: /\b(jug\w+|juegos?|aburrid\w*|entreten\w*|actividades)\b/, text: name =>
        `Ideas sencillas para un rato con ${name}:\n• Esconder y mostrar un pañuelo de color\n• Nombrar lo que ven por la ventana\n• Golpear suave dos cucharas de madera, por turnos\n• Pasar las páginas de un libro de tela` },
    { id: 'llanto', when: /\b(llora\w*|llanto|calmar\w*)\b/, text: name =>
        `Puedes ir descartando lo básico: hambre, pañal, sueño, calor o frío, y demasiado ruido o luz. En el diario de ${name} puedes ver cuánto hace de cada cuidado. Si el llanto no cede o te preocupa, consulta a su pediatra.` },
    { id: 'orden', when: /\b(organizar\w*|orden\w*|guardar\w*)\b/, text: () =>
        `Prueba a dejar lo de cada cuidado en un solo sitio: pañales, crema y muda junto al cambiador, y lo de las tomas en otra cesta. Repón al final del día, cuando revises el resumen.` },
];

// Answers for the modes without Gemini. `given` and `turn` keep Luna from repeating herself.
export function localIdea(message: string, { name, last, turn, given }: { name: string; last: string; turn: number; given: Set<string> }) {
    const text = message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const idea = ideas.find(({ when }) => when.test(text));
    if (idea && !given.has(idea.id)) {
        given.add(idea.id);
        return idea.text(name);
    }
    if (idea) return `Ya te conté las ideas que tengo guardadas sobre eso. Siguen arriba en esta conversación. Del diario de ${name}, lo más reciente: ${last[0].toLowerCase() + last.slice(1)}`;
    const asked = message.trim().replace(/\s+/g, ' ');
    const quote = '«' + (asked.length > 60 ? asked.slice(0, 57).trimEnd() + '…' : asked) + '»';
    return [
        `No tengo una respuesta guardada para ${quote}. Lo que sí sé por el diario de ${name}: ${last[0].toLowerCase() + last.slice(1)}`,
        `${quote} es una pregunta abierta y aquí no uso Gemini. Pregúntame por el diario, por ejemplo «¿Cuándo fue el último pañal?» o «Resumen de la semana».`,
        `Con ${quote} no puedo ayudarte sin conexión a Gemini. Tengo ideas para un paseo, la rutina de la noche, jugar un rato o pasar el turno. ¿Te sirve alguna?`,
    ][turn % 3];
}
