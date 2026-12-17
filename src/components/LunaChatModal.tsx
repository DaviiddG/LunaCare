import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { subDays } from 'date-fns';
import {
    ArrowUp, CalendarRange, Check, ChevronRight, ImagePlus, LoaderCircle, Mic, Moon, NotebookPen, SlidersHorizontal,
    Sparkles, Square, Timer, Trash2, Volume2, X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBabies } from '../hooks/useBabies';
import { dbHelpers } from '../lib/db';
import { isDemo, isLocal, preferences } from '../lib/demo';
import { lunaDay, lunaLast, lunaWeek } from '../lib/lunaDay';
import { localIdea } from '../lib/lunaAnswers';
import { readIntent, type Proposal } from '../lib/lunaIntent';
import { LunaSettingsModal } from './LunaSettingsModal';
import './luna-chat.css';

type Message = { id: string; role: 'user' | 'assistant'; content: string; created_at: string; preview?: string };
type Picture = { base64: string; preview: string; mimeType: string; name: string };
type Recognition = {
    lang: string;
    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
    onend: () => void;
    onerror: () => void;
    start: () => void;
    abort: () => void;
};
type VoiceWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const questions = [
    { Icon: NotebookPen, title: 'Resumen de hoy' },
    { Icon: Moon, title: '¿Cuánto durmió hoy?' },
    { Icon: Timer, title: '¿Cuándo fue la última toma?' },
    { Icon: CalendarRange, title: 'Resumen de la semana' },
];
const localMode = isLocal ? 'Modo local' : isDemo ? 'Demo local' : 'Bitácora';
const saveError = 'No pude confirmar el guardado. Revisa el historial antes de repetir el registro.';

export function LunaChatModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const { user } = useAuth();
    const { selectedBaby } = useBabies();
    if (!isOpen) return null;
    // A new profile always starts with its own history, input and pending action.
    return createPortal(
        <Conversation key={user?.id + ':' + selectedBaby?.id} userId={user?.id || ''}
            babyId={selectedBaby?.id} name={selectedBaby?.name} onClose={onClose} />,
        document.body,
    );
}

function Conversation({ userId, babyId, name, onClose }: {
    userId: string; babyId?: string; name?: string; onClose: () => void;
}) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [image, setImage] = useState<Picture | null>(null);
    const [consult, setConsult] = useState(false);
    const [review, setReview] = useState(false);
    const [pending, setPending] = useState<Proposal | null>(null);
    const [loading, setLoading] = useState(!!babyId && !!userId);
    const [settings, setSettings] = useState(false);
    const [listening, setListening] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [activeTone, setActiveTone] = useState(() => preferences.getItem('luna_profile') === 'activa');
    const [avatar, setAvatar] = useState(() => preferences.getItem('luna_icon') || '/luna-avatar.png');
    const dialog = useRef<HTMLDialogElement>(null);
    const scroll = useRef<HTMLDivElement>(null);
    const controller = useRef<AbortController | null>(null);
    const recognition = useRef<Recognition | null>(null);
    const attachment = useRef<HTMLInputElement>(null);
    const composer = useRef<HTMLTextAreaElement>(null);
    const proposal = useRef<HTMLElement>(null);
    const busy = useRef(false);
    const openQuestions = useRef(0);
    const givenIdeas = useRef(new Set<string>());
    const disabled = loading || !!pending || !userId || !babyId;

    useEffect(() => {
        const modal = dialog.current!;
        const previous = document.body.style.overflow;
        modal.showModal();
        document.body.style.overflow = 'hidden';
        const abort = new AbortController();
        controller.current = abort;
        if (babyId && userId) {
            dbHelpers.getAiConversations(babyId, 50).then(({ data, error }) => {
                if (abort.signal.aborted) return;
                if (error) throw error;
                setMessages((data || []).filter(row => ['user', 'assistant'].includes(row.role)));
            }).catch(() => {
                if (!abort.signal.aborted) setNotice('No pude recuperar la conversación anterior.');
            }).finally(() => {
                if (!abort.signal.aborted) setLoading(false);
            });
        }
        return () => {
            abort.abort();
            recognition.current?.abort();
            document.body.style.overflow = previous;
            modal.close();
        };
    }, [babyId, userId]);

    // Keep typing without reaching for the mouse. A proposal takes focus so it is read first,
    // but never its save button: a second Enter must not confirm a record.
    useEffect(() => {
        if (pending) proposal.current?.focus();
        else if (window.matchMedia('(pointer: fine)').matches) composer.current?.focus();
    }, [pending]);

    useEffect(() => {
        if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
    }, [messages, pending, loading, error, review, consult]);

    async function append(role: Message['role'], content: string, preview?: string) {
        if (!babyId || controller.current?.signal.aborted) return;
        const item = { id: crypto.randomUUID(), created_at: new Date().toISOString(), role, content, preview };
        setMessages(list => [...list, item]);
        const result = await dbHelpers.insertAiMessage({ user_id: userId, baby_id: babyId, content, role }).catch(() => null);
        if (!result || result.error) setNotice('No se pudieron guardar todos los mensajes de esta conversación.');
    }

    async function send(question?: string, approved = false) {
        if (disabled || busy.current || !babyId || !controller.current || listening) return;
        if (review && !approved) return;
        const text = question || input.trim();
        if (!text && !image) return;
        const intent = readIntent(text);
        if (!consult && !isDemo && 'general' in intent) {
            // Preserve the draft. Switching the composer alone never calls an external service.
            setConsult(true);
            setReview(true);
            setError('');
            return;
        }
        busy.current = true;
        setLoading(true);
        setError('');
        if (!question) setInput('');
        const signal = controller.current.signal;
        try {
            const content = text || 'Describe la imagen adjunta.';
            if (consult && !isDemo) {
                // Stay in chat until the user switches back or closes Luna. Send only this message.
                const { askGemini } = await import('../lib/gemini');
                const reply = await askGemini(content, image, AbortSignal.any([signal, AbortSignal.timeout(40000)]));
                if (signal.aborted) return;
                await append('user', content, image?.preview);
                await append('assistant', reply);
                setReview(false);
                setImage(null);
                return;
            }
            await append('user', content);
            if (signal.aborted) return;
            if ('summary' in intent) {
                const date = intent.yesterday ? subDays(new Date(), 1) : new Date();
                const lines = await lunaDay(babyId, intent.summary, date);
                await append('assistant', (activeTone ? '¡Vamos al resumen! ' : '') + (intent.yesterday ? 'Ayer' : 'Hoy') + ' con ' + name + '\n' + lines);
            } else if ('last' in intent) {
                await append('assistant', await lunaLast(babyId, intent.last));
            } else if ('week' in intent) {
                await append('assistant', 'Últimos 7 días con ' + name + '\n' + await lunaWeek(babyId, intent.week));
            } else if ('proposal' in intent) {
                setPending(intent.proposal);
            } else if ('general' in intent) {
                await append('assistant', localIdea(content, {
                    name: name || 'tu bebé', last: await lunaLast(babyId, 'day'), turn: openQuestions.current++, given: givenIdeas.current,
                }));
            } else {
                await append('assistant', intent.answer);
            }
        } catch (cause) {
            if (!signal.aborted) {
                if (!question) setInput(current => current || text);
                setError(consult && cause instanceof Error ? cause.message : 'No pude consultar la bitácora. Inténtalo de nuevo.');
            }
        } finally {
            busy.current = false;
            setLoading(false);
        }
    }

    async function decide(save: boolean) {
        if (!pending || busy.current || !babyId) return;
        busy.current = true;
        setLoading(true);
        setPending(null);
        try {
            if (save) {
                const result = await pending.write(dbHelpers, { user_id: userId, baby_id: babyId });
                if (result.error || !result.data?.length) throw new Error();
                window.dispatchEvent(new Event('luna-action-completed'));
            }
            await append('assistant', save ? 'Guardado en la bitácora de ' + name + '.\n' + pending.title + ' · ' + pending.details : 'Propuesta descartada.');
        } catch {
            setError(saveError);
        } finally {
            busy.current = false;
            setLoading(false);
        }
    }

    async function clear() {
        if (!babyId || busy.current || !window.confirm('¿Borrar esta conversación? Se conservarán los registros de la bitácora.')) return;
        setLoading(true);
        const result = await dbHelpers.deleteAiConversations(babyId).catch(() => null);
        if (result && !result.error) {
            setMessages([]);
            givenIdeas.current.clear();
            setConsult(false);
            setReview(false);
            setImage(null);
            setError('');
            setNotice('');
        } else setError('No pude borrar esta conversación. Inténtalo de nuevo.');
        setLoading(false);
    }

    function attach(file: File) {
        if (!consult || isDemo) return;
        if (file.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            setError('Usa una imagen JPG, PNG o WebP de hasta 2 MB.');
            return;
        }
        setError('');
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setImage({ base64: reader.result.split(',')[1], preview: reader.result, mimeType: file.type, name: file.name });
            }
        };
        reader.onerror = () => setError('No pude abrir esa imagen.');
        reader.readAsDataURL(file);
    }

    function dictate() {
        if (isDemo || !consult) return;
        if (listening) { recognition.current?.abort(); return; }
        const Speech = (window as VoiceWindow).SpeechRecognition || (window as VoiceWindow).webkitSpeechRecognition;
        if (!Speech) { setError('Este navegador no admite dictado. Puedes escribir tu pregunta.'); return; }
        const instance = new Speech();
        recognition.current = instance;
        instance.lang = 'es';
        instance.onresult = e => setInput((input + ' ' + e.results[0][0].transcript).trim().slice(0, 4000));
        instance.onend = () => setListening(false);
        instance.onerror = () => setError('No pude completar el dictado. Puedes escribir tu pregunta.');
        try { instance.start(); setListening(true); } catch { setError('No se pudo iniciar el dictado.'); }
    }

    function readAloud(text: string) {
        const voice = preferences.getItem('luna_voice');
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'es';
        utterance.pitch = voice === 'contralto' ? 0.8 : voice === 'narrador' ? 0.6 : 1.4;
        utterance.rate = voice === 'contralto' ? 0.9 : voice === 'narrador' ? 0.8 : 1;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
    }

    return (
        <dialog ref={dialog} className="luna-chat-shell" aria-labelledby="luna-chat-title"
            onClick={event => { if (event.target === event.currentTarget && !input.trim() && !pending && !settings) onClose(); }}
            onCancel={event => { event.preventDefault(); if (settings) setSettings(false); else onClose(); }}>
            <div className="luna-chat-header" inert={settings}>
                <img src={avatar} alt="" className="luna-chat-avatar" />
                <div className="luna-chat-heading">
                    <h2 id="luna-chat-title">Luna</h2>
                    <p>{consult ? 'Pregunta a Gemini' : localMode}{name && ' · ' + name}</p>
                </div>
                {messages.length > 0 && <button className="luna-chat-icon" disabled={disabled} onClick={clear} aria-label="Borrar conversación"><Trash2 size={19} /></button>}
                <button className="luna-chat-icon" onClick={() => setSettings(true)} aria-label="Configurar Luna"><SlidersHorizontal size={20} /></button>
                <button className="luna-chat-icon" onClick={onClose} aria-label="Cerrar conversación"><X size={22} /></button>
            </div>
            <div inert={settings} className="luna-chat-scroll" ref={scroll}>
                {notice && <p role="status" className="luna-chat-notice">{notice}</p>}
                {!loading && messages.length === 0 && (
                    <section className="luna-chat-welcome">
                        <div className="luna-welcome-mark"><Sparkles size={28} /></div>
                        <h3>{babyId ? (activeTone ? '¿Qué registramos para ' : '¿Cómo va el día con ') + name + '?' : 'Elige un perfil para empezar'}</h3>
                        {babyId && <p>Puedo resumir el día o preparar un registro para que lo revises antes de guardarlo.</p>}
                        {babyId && !consult && <div className="luna-chat-suggestions">
                            {questions.map(({ Icon, title }) =>
                                <button key={title} disabled={disabled} onClick={() => send(title)}>
                                    <Icon size={20} /><strong>{title}</strong><ChevronRight size={18} />
                                </button>
                            )}
                        </div>}
                    </section>
                )}
                <div role="log" aria-label="Conversación con Luna" aria-live="polite" className="luna-chat-messages">
                    {messages.map(message => (
                        <article key={message.id} className={'luna-chat-message ' + (message.role === 'user' ? 'from-user' : 'from-luna')}>
                            <div className="luna-message-author">{message.role === 'user' ? 'Tú' : 'Luna'}</div>
                            <div className="luna-message-bubble">
                                {message.preview && <img src={message.preview} className="luna-message-image" alt="Adjunto" />}
                                {message.content.replace(/TIP_(?:TITLE|CONTENT):\s*/g, '\n')}
                            </div>
                            <time dateTime={message.created_at}>
                                {new Date(message.created_at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                                {!isDemo && message.role === 'assistant' && window.speechSynthesis &&
                                    <button className="luna-chat-icon" aria-label="Escuchar respuesta" onClick={() => readAloud(message.content)}><Volume2 size={17} /></button>}
                            </time>
                        </article>
                    ))}
                </div>
                {pending && <section className="luna-action-card" ref={proposal} tabIndex={-1} aria-label="Registro por confirmar">
                    <h3>{pending.title} · {name}</h3>
                    <p>{pending.details}</p>
                    <div className="luna-action-buttons">
                        <button className="luna-chat-primary" onClick={() => decide(true)}><Check size={17} />Guardar registro</button>
                        <button className="luna-chat-secondary" onClick={() => decide(false)}>Descartar</button>
                    </div>
                </section>}
                {loading && <p className="luna-chat-loading" role="status"><LoaderCircle className="luna-chat-spin" size={18} />Un momento…</p>}
                {error && <p className="luna-chat-error" role="alert">{error}</p>}
            </div>
            <footer className="luna-chat-footer" inert={settings}>
                {!pending && <div className="luna-chat-quick">
                    {!consult && messages.length > 0 && <>
                        <button disabled={disabled} onClick={() => send('Resumen de hoy')}>Hoy</button>
                        <button disabled={disabled} onClick={() => send('¿Cuándo fue el último cuidado?')}>Último cuidado</button>
                        <button disabled={disabled} onClick={() => send('Resumen de la semana')}>Semana</button>
                        <button disabled={disabled} onClick={() => send('Ayuda')}>Ejemplos</button>
                    </>}
                    {!isDemo && <button disabled={loading || listening} onClick={() => {
                        setConsult(!consult); setImage(null); setReview(false); setError('');
                    }} className="luna-mode-toggle">{consult ? <NotebookPen size={15} /> : <Sparkles size={15} />}
                        {consult ? 'Volver a la bitácora' : 'Preguntar a Gemini'}</button>}
                </div>}
                {review && <div className="luna-review" role="status">
                    <span>Es una pregunta general. Revisa el texto antes de compartirlo con Gemini.</span>
                    <button type="button" className="luna-chat-primary" disabled={disabled || listening || !input.trim()} onClick={() => send(undefined, true)}>Enviar a Gemini</button>
                </div>}
                {consult && <p className="luna-composer-hint">Gemini recibe solo el mensaje que envíes y su adjunto. Google puede revisarlos en el nivel gratuito. Evita datos personales, de salud y fotos de personas.</p>}
                {image && consult && <div className="luna-attachment">
                    <img src={image.preview} alt="Adjunto" /><span>{image.name}</span>
                    <button disabled={loading} className="luna-chat-icon" onClick={() => setImage(null)} aria-label="Quitar imagen"><X size={18} /></button>
                </div>}
                <form className="luna-composer" onSubmit={e => { e.preventDefault(); void send(); }}>
                    {consult && <>
                        <input hidden type="file" ref={attachment} accept="image/png,image/jpeg,image/webp" onChange={e => {
                            if (e.target.files?.[0]) attach(e.target.files[0]);
                            e.target.value = '';
                        }} />
                        <button type="button" disabled={disabled} className="luna-chat-icon" aria-label="Adjuntar imagen" onClick={() => attachment.current?.click()}><ImagePlus size={20} /></button>
                        <button type="button" disabled={disabled} className="luna-chat-icon" aria-label={listening ? 'Detener dictado' : 'Dictar pregunta'} onClick={dictate}>
                            {listening ? <Square size={20} /> : <Mic size={20} />}
                        </button>
                    </>}
                    <textarea aria-label="Mensaje para Luna" maxLength={4000} rows={2} value={input} ref={composer}
                        placeholder={consult ? 'Pregunta a Gemini…' : 'Saluda, pregunta por hoy o anota un cuidado…'}
                        disabled={!!pending || !userId || !babyId} onChange={e => setInput(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                if (!listening) void send();
                            }
                        }} />
                    <button disabled={review || disabled || listening || (!input.trim() && !image)} className="luna-chat-send" aria-label="Enviar mensaje"><ArrowUp size={22} /></button>
                </form>
                <p className="luna-chat-footnote">
                    {isDemo ? isLocal ? 'Esta conversación se guarda en este navegador.' : 'Demo con datos de ejemplo. Las respuestas se calculan en este dispositivo.'
                        : consult ? 'Las respuestas de IA pueden contener errores.' : 'La bitácora se consulta sin enviar registros a Gemini.'}
                </p>
            </footer>
            {settings && <LunaSettingsModal isOpen onClose={() => setSettings(false)} onSave={value => {
                setAvatar(value.icon);
                setActiveTone(value.profile === 'activa');
                setSettings(false);
            }} />}
        </dialog>
    );
}
