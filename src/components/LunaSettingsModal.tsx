import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ImagePlus, Moon, Sun, Volume2 } from 'lucide-react';
import { compactAvatar } from '../lib/avatar';
import { dbHelpers } from '../lib/db';
import { isDemo, preferences } from '../lib/demo';
import { useAuth } from '../hooks/useAuth';

interface LunaSettings {
    profile: 'serena' | 'activa';
    frequency: 'occasional' | 'balanced' | 'frequent';
    voice: 'soprano' | 'contralto' | 'narrador';
    icon: string;
}

interface LunaSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (settings: LunaSettings) => void;
}

function readSettings(): LunaSettings {
    const frequency = preferences.getItem('luna_frequency');
    const voice = preferences.getItem('luna_voice');
    return {
        profile: preferences.getItem('luna_profile') === 'activa' ? 'activa' : 'serena',
        frequency: frequency === 'occasional' || frequency === 'frequent' ? frequency : 'balanced',
        voice: voice === 'contralto' || voice === 'narrador' ? voice : 'soprano',
        icon: preferences.getItem('luna_icon') || '/luna-avatar.png',
    };
}

export function LunaSettingsModal({ isOpen, ...props }: LunaSettingsModalProps) {
    return isOpen ? <SettingsEditor {...props} /> : null;
}

function SettingsEditor({ onClose, onSave }: Omit<LunaSettingsModalProps, 'isOpen'>) {
    const [settings, setSettings] = useState(readSettings);
    const { user } = useAuth();

    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const file = useRef<HTMLInputElement>(null);
    const back = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        back.current?.focus();
    }, []);

    const changeIcon = async (image: File) => {
        setError('');
        if (image.size > 10 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
            setError('Elige una imagen JPG, PNG o WebP de hasta 10 MB.');
            return;
        }
        setSaving(true);
        try {
            const icon = await compactAvatar(image);
            setSettings(prev => ({ ...prev, icon }));
        } catch {
            setError('No pude abrir esa imagen. Prueba con otra.');
        } finally {
            setSaving(false);
        }
    };

    const handleSave = async () => {
        if (!user || saving) return;
        setSaving(true);
        setError('');
        try {
            const values = {
                luna_profile: settings.profile,
                luna_frequency: settings.frequency,
                luna_voice: settings.voice,
                luna_icon: settings.icon,
            };
            const result = await dbHelpers.updateUserSettings(user.id, values);
            if (result.error) throw result.error;
            for (const [key, value] of Object.entries(values)) preferences.setItem(key, value);
            window.dispatchEvent(new Event('luna-settings-updated'));
            onSave(settings);
        } catch {
            setError('No se pudo guardar la configuración. Inténtalo de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    function sample() {
        if (!window.speechSynthesis) { setError('Este navegador no permite escuchar una muestra.'); return; }
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance('Hola, soy Luna. ¿Cómo va tu día?');
        speech.lang = 'es';
        speech.pitch = settings.voice === 'soprano' ? 1.4 : settings.voice === 'contralto' ? 0.8 : 0.6;
        speech.rate = settings.voice === 'soprano' ? 1 : settings.voice === 'contralto' ? 0.9 : 0.8;
        window.speechSynthesis.speak(speech);
    }

    return (
        <section className="luna-settings" aria-label="Ajustes de Luna">
            <header className="luna-chat-header">
                <button className="luna-chat-icon" ref={back} onClick={onClose} aria-label="Volver al chat"><ArrowLeft size={21} /></button>
                <div className="luna-chat-heading"><h2>Ajustes de Luna</h2></div>
            </header>
            <div className="luna-settings-content">
                <div className="luna-settings-avatar">
                    <img src={settings.icon} alt="Icono de Luna" />
                    <input type="file" hidden ref={file} accept="image/jpeg,image/png,image/webp" onChange={event => {
                        if (event.target.files?.[0]) void changeIcon(event.target.files[0]);
                        event.target.value = '';
                    }} />
                    <div>
                        <button disabled={saving} className="luna-chat-secondary" onClick={() => file.current?.click()}><ImagePlus size={18} />Cambiar icono</button>
                        {settings.icon !== '/luna-avatar.png' && <button disabled={saving} className="luna-chat-secondary"
                            onClick={() => setSettings(prev => ({ ...prev, icon: '/luna-avatar.png' }))}>Restablecer</button>}
                    </div>
                </div>
                <fieldset>
                    <legend>El tono de Luna</legend>
                    <div className="luna-settings-profiles">
                        {([{ value: 'serena', title: 'Noche serena', Icon: Moon }, { value: 'activa', title: 'Día activo', Icon: Sun }] as const)
                            .map(({ value, title, Icon }) => (
                                <label key={value}>
                                    <input type="radio" name="luna-profile" checked={settings.profile === value} onChange={() => setSettings({ ...settings, profile: value })} />
                                    <span><Icon size={22} /><strong>{title}</strong></span>
                                </label>
                            ))}
                    </div>
                </fieldset>
                {!isDemo && <>
                    <fieldset>
                        <legend>Consejos en las consultas con Gemini</legend>
                        <div className="luna-settings-options">
                            {([{ value: 'occasional', title: 'Cuando los pida' }, { value: 'balanced', title: 'Cuando sean útiles' },
                                { value: 'frequent', title: 'Con más frecuencia' }] as const).map(({ value, title }) => (
                                <label key={value}>
                                    <input type="radio" name="luna-frequency" checked={settings.frequency === value} onChange={() => setSettings({ ...settings, frequency: value })} />
                                    <strong>{title}</strong>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <div className="luna-settings-voice">
                        <label htmlFor="luna-voice">Voz de lectura</label>
                        <select id="luna-voice" value={settings.voice} onChange={e => setSettings({ ...settings, voice: e.target.value as LunaSettings['voice'] })}>
                            <option value="soprano">Suave y aguda</option><option value="contralto">Cálida y grave</option><option value="narrador">Narradora</option>
                        </select>
                        <button className="luna-chat-secondary" onClick={sample}><Volume2 size={18} />Escuchar muestra</button>
                    </div>
                </>}
            </div>
            <footer className="luna-settings-footer">
                {error && <p className="luna-chat-error" role="alert">{error}</p>}
                <button className="luna-chat-primary" disabled={saving} onClick={handleSave}><Check size={18} />Guardar preferencias</button>
            </footer>
        </section>
    );
}
