// The caregiver chooses the date of waking up. Interpret clock values
// locally, then serialize the actual instants for Supabase's timestamptz.
export function sleepInterval(wakeDate: string, from: string, to: string, now = new Date()) {
    const start = new Date(`${wakeDate}T${from}:00`);
    const end = new Date(`${wakeDate}T${to}:00`);
    if (from > to) start.setDate(start.getDate() - 1);
    if (start.getHours() !== Number(from.slice(0, 2)) || end.getHours() !== Number(to.slice(0, 2)) || start >= end) {
        throw new Error('Revisa las horas de inicio y fin. Deben ser válidas y distintas.');
    }
    if (end > now) throw new Error('El despertar debe ser anterior a la hora actual.');
    return { start, end };
}
