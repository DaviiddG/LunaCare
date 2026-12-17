import type { SummaryKind } from './lunaDay';
import type { dbHelpers } from './db';

export type Proposal = {
    title: string;
    details: string;
    write: (db: typeof dbHelpers, ids: { user_id: string; baby_id: string }) => ReturnType<typeof dbHelpers.insertDiet>;
};
type Intent = { summary: SummaryKind; yesterday: boolean } | { answer: string } | { proposal: Proposal } | { general: true };

const examples = 'Prueba con “Resumen de hoy”, “Durmió 45 minutos”, “Pañal mojado”, “Pecho 10 min”, “Fórmula 90 ml” o “Comió pera y avena”.';
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const number = (raw: string) => Number(raw.replace(',', '.'));

// Keep this deliberately narrow. A question, a negation or an ambiguous
// quantity must never turn into a write. Each proposal still requires review.
export function readIntent(message: string, now = new Date()): Intent {
    const input = message.trim().replace(/[.!]+$/, '').trim();
    const text = normalize(input).replace(/^(?:registr(?:a|ar)|anot(?:a|ar)|agrega|guarda)\s+/, '');
    const yesterday = /\bayer\b/.test(text);
    const summary = (kind: SummaryKind): Intent => ({ summary: kind, yesterday });
    const phrase = text.replace(/[¡!¿?.,]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(?:hey+|hol+a+|holi|ey|buenas|buenos dias|buenas (?:tardes|noches)|saludos)(?: luna)?(?: (?:como estas|que tal))?$/.test(phrase)) {
        return { answer: '¡Hola! Soy Luna. ¿Cómo va el día? Puedo mostrarte el resumen de hoy o ayudarte a registrar un cuidado.' };
    }
    if (/^(?:muchas )?gracias(?: luna)?$/.test(phrase)) return { answer: '¡Con gusto! Aquí estoy cuando me necesites.' };
    if (/^(?:quien eres|como te llamas|que eres)$/.test(phrase)) return { answer: 'Soy Luna, tu asistente para llevar el diario de cuidados. ¿Qué te gustaría revisar?' };
    if (/^(?:como estas|que tal)(?: luna)?$/.test(phrase)) return { answer: '¡Lista para ayudarte! ¿Quieres ver cómo va el día o anotar algo nuevo?' };
    if (/^(?:ayuda|ejemplos|que (?:puedes hacer|haces)|como funciona[sn]?)$/.test(phrase)) {
        return { answer: 'Puedo consultar hoy y ayer o preparar un registro para que lo confirmes. ' + examples };
    }
    if (/^(?:adios|chao|hasta luego)(?: luna)?$/.test(phrase)) return { answer: '¡Hasta pronto! Tu diario queda aquí para cuando vuelvas.' };

    const sleep = text.match(/^(?:durmio|siesta|sueno)\s+(?:(\d{1,2})\s*(?:horas?|h))?\s*(?:y\s*)?(?:(\d{1,4})\s*(?:minutos?|min|m))?$/);
    if (sleep) {
        const minutes = Number(sleep[1] || 0) * 60 + Number(sleep[2] || 0);
        if (!minutes || minutes > 1440) return { answer: 'Indica una duración entre un minuto y 24 horas.' };
        const start = new Date(now.getTime() - minutes * 60000);
        const time = (date: Date) => date.toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        return { proposal: {
            title: 'Sueño',
            details: minutes + ' min · ' + time(start) + ' → ' + time(now),
            write: (db, ids) => db.insertSleepLog({
                ...ids, start_time: start.toISOString(), end_time: now.toISOString(),
                duration: Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm',
            }),
        } };
    }

    const diaper = text.match(/^(?:cambie (?:el )?|cambio de )?panal (mojado|sucio|seco|ambos|pipi|popo)$/);
    if (diaper) {
        const status = diaper[1][0].toUpperCase() + diaper[1].slice(1);
        return { proposal: {
            title: 'Pañal', details: status,
            write: (db, ids) => db.insertDiaper({ ...ids, status, observations: '' }),
        } };
    }

    const nursing = text.match(/^(?:tomo )?(?:pecho|lactancia) (?:durante )?(\d{1,3})\s*(?:minutos?|min|m)$/);
    const quantityFirst = text.match(/^(?:tomo )?(\d{1,4})\s*ml de (formula|leche materna)$/);
    const bottle = text.match(/^(?:tomo )?(?:biberon (?:de )?)?(formula|leche materna) (\d{1,4})\s*ml$/)
        || (quantityFirst && [quantityFirst[0], quantityFirst[2], quantityFirst[1]]);
    if (nursing || bottle) {
        const amount = Number(nursing ? nursing[1] : bottle?.[2]);
        if (!amount) return { answer: 'La cantidad debe ser mayor que cero.' };
        const type = nursing ? 'breast' : bottle?.[1] === 'formula' ? 'bottle_formula' : 'bottle_breastmilk';
        return { proposal: {
            title: nursing ? 'Lactancia' : type === 'bottle_formula' ? 'Biberón de fórmula' : 'Biberón de leche materna',
            details: amount + (nursing ? ' min' : ' ml'),
            write: (db, ids) => db.insertDiet({ ...ids, type, amount, observations: '' }),
        } };
    }

    const solids = input.match(/^(?:(?:registra|anota) )?(?:comi[óo]|s[óo]lidos) ([\p{L} ,]{2,120})$/iu);
    if (solids && !yesterday && !/\b(hoy|ayer|resumen|no|como|cuando)\b/.test(text)) {
        const foods = solids[1].split(/,| y /i).map(f => f.trim()).filter(Boolean);
        if (foods.length) return { proposal: {
            title: 'Sólidos', details: foods.join(', '),
            write: (db, ids) => db.insertSolids({ ...ids, foods, amount: '', observations: '' }),
        } };
    }

    const temperature = text.match(/^temperatura (\d{2,3}(?:[.,]\d+)?)\s*°?([cf])$/);
    if (temperature) {
        const value = number(temperature[1]);
        const unit = temperature[2].toUpperCase();
        return { proposal: {
            title: 'Temperatura', details: value + ' °' + unit,
            write: (db, ids) => db.insertTemperature({ ...ids, temperature: value, unit }),
        } };
    }
    const growth = text.match(/^(?:crecimiento|peso) (\d{1,3}(?:[.,]\d+)?)\s*kg(?: y|,)? (?:altura )?(\d{1,3}(?:[.,]\d+)?)\s*cm$/);
    if (growth && number(growth[1]) > 0 && number(growth[2]) > 0) {
        const weight = number(growth[1]);
        const height = number(growth[2]);
        return { proposal: {
            title: 'Crecimiento', details: weight + ' kg · ' + height + ' cm',
            write: (db, ids) => db.insertGrowth({ ...ids, weight, height }),
        } };
    }
    const activity = input.match(/^actividad (.{1,60}) (\d{1,3})\s*(?:minutos?|min|m)$/i);
    if (activity && Number(activity[2]) > 0) return { proposal: {
        title: 'Actividad', details: activity[1] + ' · ' + activity[2] + ' min',
        write: (db, ids) => db.insertActivity({ ...ids, activity_type: activity[1], duration_minutes: Number(activity[2]), observations: '' }),
    } };
    const medicine = input.match(/^medicamento ([^,?]{1,60}), ([^?]{1,40})$/i);
    if (medicine) return { proposal: {
        title: 'Medicamento administrado', details: medicine[1] + ' · ' + medicine[2],
        write: (db, ids) => db.insertMedicine({ ...ids, name: medicine[1], dosage: medicine[2], observations: '' }),
    } };

    if (/\b(perfil|elimina|eliminar|borra|borrar|agregar bebe|nuevo bebe)\b/.test(text)) {
        return { answer: 'Para añadir, editar o eliminar perfiles, abre Ajustes.' };
    }
    if (/^(registra|registrar|anota|anotar|guarda|agrega)\b/.test(normalize(input))) {
        return { answer: 'No pude preparar ese registro. ' + examples };
    }
    // Distinguish a request for ideas from a lookup, even when both mention a diary keyword.
    if (/^(?:dame|recomienda|sugiere|explica|ayudame|ideas|consejos|como (?:puedo|organizar|preparar|hacer)|que (?:llevo|llevar|puedo|debo|recomiendas|necesito))\b/.test(phrase)) return { general: true };
    if (/\d/.test(text)) return { answer: 'Me falta algún detalle para registrar esa cantidad. ' + examples };
    if (/\b(?:semana|mes|anteayer)\b/.test(text)) return { answer: 'En Reportes puedes elegir una semana o un mes y consultar los totales por día.' };
    if (/\b(sueno|durmio|dormido|dormir|siestas?)\b/.test(text)) return summary('sleep');
    if (/\b(panal|panales|cambios?)\b/.test(text)) return summary('diapers');
    if (/\b(biberon|biberones|formula)\b/.test(text)) return summary('bottle');
    if (/\b(pecho|lactancia)\b/.test(text)) return summary('diet');
    if (/\b(tomas?|alimentacion)\b/.test(text)) return summary('feeding');
    if (/\b(solidos|papillas?)\b/.test(text)) return summary('solids');
    if (/\b(alimentos?|comida|comio|tomo)\b/.test(text)) return summary('feeding');
    if (/\b(resumen|registros|bitacora)\b/.test(text) || /^(?:hoy|ayer|como (?:va|fue) el dia|que paso (?:hoy|ayer))$/.test(phrase)) return summary('day');
    return { general: true };
}
