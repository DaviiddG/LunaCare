import { useState, useEffect, useRef } from 'react'
import { MoonStar, Sun, Check } from 'lucide-react'
import { format } from 'date-fns'
import { dbHelpers } from '../lib/db'
import { CareForm, Notes, Options } from '../components/CareForm'
import { sleepInterval } from '../lib/sleepInterval'
import { isDemo, preferences } from '../lib/demo'
import { useAuth } from '../hooks/useAuth'
import { useBabies } from '../hooks/useBabies'

function useTimer(startTime: Date | null) {
    const [elapsed, setElapsed] = useState('00:00:00');
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (startTime) {
            const update = () => {
                const diff = Date.now() - startTime.getTime();
                const h = Math.floor(diff / 3600000);
                const m = Math.floor((diff % 3600000) / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                setElapsed(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
            };
            update();
            intervalRef.current = setInterval(update, 1000);
        }
        return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
    }, [startTime]);

    return startTime ? elapsed : '00:00:00';
}


export function SleepPage() {
    const { user } = useAuth();
    const { selectedBaby } = useBabies();



    const timerKey = selectedBaby?.id ? 'sleep_start_' + selectedBaby.id : '';
    const [startTime, setStartTime] = useState<Date | null>(() => {
        const saved = timerKey && preferences.getItem(timerKey);
        return saved && Date.parse(saved) <= Date.now() ? new Date(saved) : null;
    });
    const [loading, setLoading] = useState(false);
    const [timerStatus, setTimerStatus] = useState('');
    const [manualError, setManualError] = useState('');
    const [wakeDate, setWakeDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));

    const [manualStart, setManualStart] = useState('');
    const [manualEnd, setManualEnd] = useState('');
    const [notes, setNotes] = useState('');
    const [manualLoading, setManualLoading] = useState(false);
    const [manualSaved, setManualSaved] = useState(false);

    const elapsed = useTimer(startTime);
    const isSleeping = startTime !== null;
    const [sleepType, setSleepType] = useState<'siesta' | 'nocturno'>(() =>
        startTime ? preferences.getItem(timerKey + ':type') === 'siesta' ? 'siesta' : 'nocturno'
            // Suggest the usual choice for this time of day. It can still be changed.
            : new Date().getHours() >= 7 && new Date().getHours() < 19 ? 'siesta' : 'nocturno');
    const saveError = 'No se pudo confirmar el guardado. Revisa el historial antes de repetir el registro.';

    const saveSleep = async (start: Date, end: Date, observations: string) => {
        if (!user || !selectedBaby) return false;
        const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
        const result = await dbHelpers.insertSleepLog({
            start_time: start.toISOString(),
            end_time: end.toISOString(),
            duration: `${Math.floor(minutes / 60)}h ${minutes % 60}m`,
            user_id: user.id,
            baby_id: selectedBaby.id,
            // The existing cloud schema only has times and duration.
            ...(isDemo ? { observations, type: sleepType } : {}),
        }).catch(() => null);
        if (result?.error || !result?.data?.length) return false;
        window.dispatchEvent(new Event('luna-action-completed'));
        return true;
    };

    const handleToggleSleep = async () => {
        if (!user || !timerKey || loading || manualLoading) return;
        setTimerStatus('');
        if (!startTime) {
            const now = new Date();
            try {
                if (isDemo) preferences.setItem(timerKey + ':type', sleepType);
                preferences.setItem(timerKey, now.toISOString());
                setStartTime(now);
            } catch {
                setTimerStatus('No se pudo iniciar el temporizador. Revisa el almacenamiento del navegador.');
            }
            return;
        }

        setLoading(true);
        if (await saveSleep(startTime, new Date(), '')) {
            preferences.removeItem(timerKey);
            preferences.removeItem(timerKey + ':type');
            setStartTime(null);
            setTimerStatus('Sueño guardado.');
        } else {
            setTimerStatus(saveError);
        }
        setLoading(false);
    };

    const handleManualSave = async () => {
        if (!user || !selectedBaby || !wakeDate || !manualStart || !manualEnd || manualLoading || loading) return;
        setManualError('');
        setManualSaved(false);
        setManualLoading(true);
        try {
            const { start, end } = sleepInterval(wakeDate, manualStart, manualEnd);
            if (!await saveSleep(start, end, notes.trim())) throw new Error(saveError);
            setManualSaved(true);
            setManualStart('');
            setManualEnd('');
            setNotes('');
        } catch (cause) {
            setManualError(cause instanceof Error ? cause.message : saveError);
        } finally {
            setManualLoading(false);
        }
    };


    function clearMessage() {
        setManualError('')
        setManualSaved(false)
    }

    return <CareForm kind="sleep">
      <div className="care-stopwatch" data-sleeping={isSleeping}>
        {isSleeping ? <MoonStar /> : <Sun />}
        <strong>{elapsed}</strong>
        <span>{isSleeping ? 'Durmiendo desde las ' + format(startTime, 'HH:mm') : 'Cronómetro de sueño'}</span>
      </div>
      {isDemo && <Options title="Tipo de sueño" value={sleepType === 'siesta' ? 'Siesta' : 'Noche'}
        options={['Siesta', 'Noche']} choose={type => setSleepType(type === 'Siesta' ? 'siesta' : 'nocturno')} disabled={isSleeping} />}
      <button type="button" className="lc-button" onClick={handleToggleSleep} disabled={loading || manualLoading}>
        {isSleeping ? <Sun size={19} /> : <MoonStar size={19} />}
        {loading ? 'Guardando…' : isSleeping ? 'Despertar' : '¡A dormir!'}
      </button>
      {timerStatus && <p role="status">{timerStatus}</p>}
      <h2 className="lc-title">Registro manual</h2>
      <div className="care-when">
      <label>Fecha de despertar
        <input type="date" value={wakeDate} max={format(new Date(),'yyyy-MM-dd')} onChange={e => { setWakeDate(e.target.value); clearMessage() }} />
      </label>
      <div className="care-sides">
        <label>Hora de inicio<input type="time" value={manualStart} onChange={e => { setManualStart(e.target.value); clearMessage() }} /></label>
        <label>Hora de fin<input type="time" value={manualEnd} onChange={e => { setManualEnd(e.target.value); clearMessage() }} /></label>
      </div>
      </div>
      {manualEnd && manualStart > manualEnd && <p>Este sueño empezó el día anterior al despertar.</p>}
      {isDemo && <Notes value={notes} setValue={text => {setNotes(text); clearMessage()}} hint="¿Cómo fue el despertar?" />}
      {manualError && <p role="alert">{manualError}</p>}
      {manualSaved && <p role="status">Sesión guardada.</p>}
      <button type="button" className="lc-button" onClick={handleManualSave} disabled={manualLoading || loading || !wakeDate || !manualStart || !manualEnd}>
        <Check size={18} />{manualLoading ? 'Guardando…' : 'Guardar sesión'}
      </button>
    </CareForm>
}
