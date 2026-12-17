import { useState } from 'react';
import { ArrowLeft, Plus, Download, LogOut, ChevronDown, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import { useBabies } from '../hooks/useBabies';
import { isDemo, isLocal, exitDemo, preferences, saveDemoName, resetDemo } from '../lib/demo';
import { downloadLocalRecords } from '../lib/demoDb';
import { compactAvatar } from '../lib/avatar';
import { supabase } from '../lib/supabase';
import { dbHelpers } from '../lib/db';
import { useAuth } from '../hooks/useAuth';
import type { Baby } from '../contexts/BabiesContext';
import { useNavigate } from 'react-router-dom';
import { Dialog } from '../components/JournalUI';
import { AnimatedThemeToggler } from '../components/AnimatedThemeToggler';
import { babyAvatarUrl, getBabyAvatarUrl } from '../lib/utils';

type BabyForm = {
    id: string;
    name: string;
    birth_date: string;
    weight: string;
    height: string;
    gender: string;
    expanded: boolean;
    saving: boolean;
    saved: boolean;
    avatar_url: string;
    imageFile: File | null;
    imagePreview: string | null;
};

function babyForm(baby: Baby): BabyForm {
    return {
        ...baby,
        weight: baby.weight ? String(baby.weight) : '',
        height: baby.height ? String(baby.height) : '',
        gender: baby.gender || '', avatar_url: baby.avatar_url || '',
        saved: false, saving: false, expanded: false, imagePreview: null, imageFile: null,
    };
}

export function SettingsPage() {
    const { user } = useAuth();
    const { babies: profiles, loading, error, fetchBabies } = useBabies();
    const navigate = useNavigate();
    const today = format(new Date(), 'yyyy-MM-dd');
    const [drafts, setDrafts] = useState<Record<string, BabyForm>>({});
    const babies = profiles.map(profile => drafts[profile.id] ?? babyForm(profile));
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [profileName, setProfileName] = useState<string>(user?.user_metadata?.full_name || 'Mi familia');
    const [babyToDelete, setBabyToDelete] = useState<BabyForm | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [message, setMessage] = useState('');

    const editBaby = (baby: BabyForm, fields: Partial<BabyForm>) => {
        setDrafts(prev => ({ ...prev, [baby.id]: { ...(prev[baby.id] ?? baby), ...fields } }));
    };

    const handleFileChange = (baby: BabyForm, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = () => editBaby(baby, { imageFile: file, imagePreview: String(reader.result), saved: false });
            reader.readAsDataURL(file);
        }
    };

    const saveBaby = async (baby: BabyForm) => {
        if (!user || baby.saving) return;
        if (!baby.name.trim() || !baby.birth_date || baby.birth_date > today || Number(baby.weight) < 0 || Number(baby.height) < 0) {
            setMessage('Revisa el nombre, la fecha de nacimiento y las medidas del bebé.');
            return;
        }
        setMessage('');
        editBaby(baby, { saving: true });
        try {
            const avatar_url = baby.imageFile ? await compactAvatar(baby.imageFile) : baby.avatar_url;
            const { error } = await dbHelpers.upsertBabyProfile({
                id: baby.id, user_id: user.id, name: baby.name.trim(), birth_date: baby.birth_date,
                weight: Number(baby.weight), height: Number(baby.height), gender: baby.gender, avatar_url,
            });
            if (error) {
                setMessage(error.code === 'LOCAL' ? error.message : 'No pudimos guardar el perfil. Revisa tu conexión.');
                return;
            }
            editBaby(baby, { saved: true, avatar_url, imageFile: null, imagePreview: null });
            await fetchBabies();
        } catch {
            setMessage('No pudimos guardar los cambios. Comprueba la foto e inténtalo de nuevo.');
        } finally {
            editBaby(baby, { saving: false });
        }
    };

    const confirmDelete = async () => {
        if (!babyToDelete || !user || deleting) return;
        setDeleting(true);
        setMessage('');
        const { error } = await dbHelpers.deleteBabyProfile(babyToDelete.id, user.id).catch(() => ({ error: true }));
        setDeleting(false);
        setBabyToDelete(null);
        if (error) return setMessage('No pudimos eliminar el perfil. Inténtalo de nuevo.');
        await fetchBabies();
    };

    const handleLogout = async () => {
        if (isDemo) return exitDemo();
        const { error } = await supabase.auth.signOut();
        if (error) return setMessage('No pudimos cerrar la sesión. Inténtalo de nuevo.');
        preferences.setItem('theme', 'light');
        for (const key of ['luna_icon', 'luna_profile', 'luna_frequency', 'luna_voice']) preferences.removeItem(key);
        document.documentElement.classList.remove('dark');
        document.documentElement.removeAttribute('data-role');
        navigate('/login');
    };

    const saveProfile = async () => {
        if (!user || !profileName.trim()) return;
        setMessage('');
        try {
            if (isDemo) saveDemoName(profileName);
            else {
                const { error } = await supabase.auth.updateUser({ data: { full_name: profileName.trim() } });
                if (error) throw error;
            }
            setIsEditingProfile(false);
        } catch {
            setMessage('No pudimos guardar el nombre. Inténtalo de nuevo.');
        }
    };

    if (loading) return <p role="status" className="p-8 text-center">Cargando configuración…</p>;

    return (
        <div className="bg-[#f8f8fd] dark:bg-[#13131f] text-[#292644] dark:text-slate-100 min-h-screen pb-28 font-['Plus_Jakarta_Sans',sans-serif]">
            <main className="max-w-xl mx-auto px-4 pt-5 space-y-5">
                <header>
                    <button className="inline-flex h-11 items-center gap-2 text-sm font-semibold text-[#6854c6] dark:text-violet-300 hover:underline"
                        onClick={() => navigate('/')}>
                        <ArrowLeft size={18} aria-hidden="true" /> Volver al inicio
                    </button>
                    <h1 className="text-[26px] font-bold tracking-tight">Configuración</h1>
                </header>
                {(message || error) && <div role="alert" className="sticky top-2 z-10 p-3 rounded-xl bg-red-50 text-sm text-red-800">
                    {message || error}
                    {error && <button className="ml-2 font-bold underline" onClick={fetchBabies}>Reintentar</button>}
                </div>}
                {/* Parent Profile Section */}
                <section className="bg-white dark:bg-slate-900/50 p-4 rounded-[20px] shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#6854c6]/10 flex items-center justify-center overflow-hidden border-2 border-[#6854c6]/20">
                                <span className="text-[#6854c6] dark:text-violet-300 font-bold text-3xl">{profileName.charAt(0).toUpperCase()}</span>
                            </div>
                        </div>
                        <div className="flex-1 min-w-0 break-words">
                            {isEditingProfile ? (
                                <input
                                    type="text"
                                    aria-label="Nombre"
                                    value={profileName} maxLength={80}
                                    onChange={(e) => setProfileName(e.target.value)}
                                    className="w-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white px-2 py-1 rounded text-xl font-bold leading-tight outline-none focus:ring-2 focus:ring-[#6854c6]"
                                    autoFocus
                                />
                            ) : (
                                <h2 className="text-xl font-bold leading-tight">{profileName}</h2>
                            )}
                            <p className="text-slate-500 dark:text-slate-300 text-sm">{isLocal ? 'Modo local' : isDemo ? 'Demo' : user?.email}</p>
                        </div>
                        {isEditingProfile ? (
                            <button onClick={saveProfile} disabled={!profileName.trim()} className="bg-[#6854c6] text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-[#6854c6]/90 transition-colors">
                                Guardar
                            </button>
                        ) : (
                            <button onClick={() => setIsEditingProfile(true)} className="bg-[#6854c6]/10 text-[#6854c6] dark:text-violet-300 px-4 py-2 rounded-lg text-sm font-bold hover:bg-[#6854c6]/20 transition-colors">
                                Editar
                            </button>
                        )}
                    </div>
                </section>

                {/* Baby Profile Management */}
                <section>
                    <div className="flex justify-between items-center mb-1">
                        <h2 className="font-bold text-base">Perfiles de bebé</h2>
                        <button className="inline-flex items-center gap-1 h-11 text-sm font-semibold text-[#6854c6] dark:text-violet-300 hover:underline" onClick={() => navigate('/add-baby')}>
                            <Plus aria-hidden="true" size={17} /> Añadir bebé
                        </button>
                    </div>
                    <div className="bg-white dark:bg-slate-900/50 rounded-[20px] shadow-sm overflow-hidden">
                        {babies.map((baby) => (
                            <div key={baby.id} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                                <div
                                    role="button" tabIndex={0} aria-expanded={baby.expanded}
                                    onKeyDown={event => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            editBaby(baby, { expanded: !baby.expanded });
                                        }
                                    }}
                                    className="flex items-center p-4 gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                                    onClick={() => editBaby(baby, { expanded: !baby.expanded })}
                                >
                                    <div className="w-12 h-12 rounded-lg bg-[#a8e6cf]/20 flex items-center justify-center overflow-hidden">
                                        <img
                                            src={getBabyAvatarUrl(baby.avatar_url, baby.name, baby.gender)}
                                            alt="Avatar"
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                e.currentTarget.onerror = null;
                                                e.currentTarget.src = babyAvatarUrl(baby.name, baby.gender);
                                            }}
                                        />
                                    </div>
                                    <div className="flex-1 min-w-0 break-words">
                                        <p className="font-semibold text-slate-900 dark:text-slate-100">Perfil de {baby.name || 'Bebé'}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-300">{baby.gender === 'niño' ? 'Niño' : baby.gender === 'niña' ? 'Niña' : 'Bebé'}</p>
                                    </div>
                                    <ChevronDown size={20} aria-hidden="true" className={baby.expanded ? 'rotate-180' : ''} />
                                </div>
                                {baby.expanded && (
                                    <div className="p-4 bg-slate-50 dark:bg-slate-800/30 space-y-4">
                                        <div className="flex flex-col items-center mb-6">
                                            <div className="relative">
                                                <input
                                                    type="file"
                                                    aria-label="Foto del bebé"
                                                    accept="image/png,image/jpeg,image/webp"
                                                    className="hidden"
                                                    id={`file-upload-${baby.id}`}
                                                    onChange={(e) => handleFileChange(baby, e)}
                                                />
                                                <div
                                                    onClick={() => document.getElementById(`file-upload-${baby.id}`)?.click()}
                                                    className="w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-800 border-4 border-white dark:border-slate-700 shadow-md flex items-center justify-center overflow-hidden cursor-pointer group hover:opacity-90 transition-opacity"
                                                >
                                                    <img
                                                        src={baby.imagePreview || getBabyAvatarUrl(baby.avatar_url, baby.name, baby.gender)}
                                                        alt="Vista previa"
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.onerror = null;
                                                            e.currentTarget.src = babyAvatarUrl(baby.name, baby.gender);
                                                        }}
                                                    />
                                                </div>
                                                <button
                                                    onClick={() => document.getElementById(`file-upload-${baby.id}`)?.click()}
                                                    aria-label="Cambiar foto del bebé"
                                                    className="absolute bottom-0 right-0 bg-[#6854c6] text-white w-8 h-8 rounded-full border-4 border-white dark:border-slate-800 flex items-center justify-center shadow-lg active:scale-90 transition-transform"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor={"name-" + baby.id} className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-1 block">Nombre</label>
                                            <input
                                                type="text"
                                                id={"name-" + baby.id} value={baby.name}
                                                onChange={e => editBaby(baby, { name: e.target.value, saved: false })}
                                                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#6854c6] outline-none"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor={"birth_date-" + baby.id} className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-1 block">Fecha de nacimiento</label>
                                                <input
                                                    type="date"
                                                    id={"birth_date-" + baby.id} value={baby.birth_date}
                                                    max={today}
                                                    onChange={e => editBaby(baby, { birth_date: e.target.value, saved: false })}
                                                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#6854c6] outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor={"gender-" + baby.id} className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-1 block">Género</label>
                                                <select
                                                    id={"gender-" + baby.id} value={baby.gender}
                                                    onChange={e => editBaby(baby, { gender: e.target.value, saved: false })}
                                                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#6854c6] outline-none"
                                                >
                                                    <option value="">Seleccionar...</option>
                                                    <option value="niña">Niña</option>
                                                    <option value="niño">Niño</option>
                                                    <option value="otro">Otro</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor={"weight-" + baby.id} className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-1 block">Peso (kg)</label>
                                                <input
                                                    type="number" step="0.01"
                                                    id={"weight-" + baby.id} value={baby.weight}
                                                    onChange={e => editBaby(baby, { weight: e.target.value, saved: false })}
                                                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#6854c6] outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor={"height-" + baby.id} className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-1 block">Altura (cm)</label>
                                                <input
                                                    type="number" step="0.1"
                                                    id={"height-" + baby.id} value={baby.height}
                                                    onChange={e => editBaby(baby, { height: e.target.value, saved: false })}
                                                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#6854c6] outline-none"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex gap-2 mt-2">
                                            <button
                                                onClick={() => saveBaby(baby)}
                                                disabled={baby.saving}
                                                className="flex-1 bg-[#6854c6] hover:bg-[#6854c6]/90 text-white font-bold py-2 rounded-lg text-sm transition-colors"
                                            >
                                                {baby.saving ? 'Guardando...' : baby.saved ? '¡Guardado con éxito!' : 'Guardar datos'}
                                            </button>
                                            <button
                                                onClick={() => setBabyToDelete(baby)}
                                                className="px-4 bg-red-500/10 hover:bg-red-500/20 text-red-500 font-bold py-2 rounded-lg text-sm transition-colors"
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* AI Preferences */}
                <section>
                    <h2 className="font-bold text-base mb-3">Aplicación</h2>
                    <div className="bg-white dark:bg-slate-900/50 rounded-[20px] shadow-sm overflow-hidden">
                        {/* Night Mode Toggle */}
                        <div className="flex items-center p-4 gap-4 bg-[#6854c6]/5 text-slate-900 dark:text-slate-100 justify-between">
                            <div>
                                <p className="font-semibold text-[#6854c6] dark:text-violet-300">Tema visual</p>
                                <p className="text-xs text-[#69677e] dark:text-slate-300">Alternar entre claro y oscuro</p>
                            </div>
                            <AnimatedThemeToggler className="w-12 h-12 bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700" />
                        </div>
                    </div>
                </section>

                {isDemo && <section className="bg-white dark:bg-slate-900 p-5 rounded-[20px] shadow-sm space-y-3">
                    <h2 className="font-bold">{isLocal ? 'Datos en este navegador' : 'Datos de la demo'}</h2>
                    <p className="text-sm text-[#69677e] dark:text-slate-300 leading-6">
                        {isLocal
                            ? 'Si borras los datos del sitio, perderás tus registros. Puedes descargar los perfiles, fotos, actividades y conversaciones locales en un archivo JSON. Guárdalo en un lugar privado.'
                            : 'Restablecer la demo elimina solo los cambios de prueba y recupera la familia de ejemplo.'}
                    </p>
                    {isLocal
                        ? <button className="inline-flex items-center gap-2 min-h-11 text-sm text-[#6854c6] dark:text-violet-300 font-bold hover:underline" onClick={() => {
                            try { downloadLocalRecords(); } catch { setMessage('No pudimos descargar los registros. Revisa el almacenamiento del navegador.'); }
                        }}>
                            <Download aria-hidden="true" size={18} /> Descargar datos (JSON)
                        </button>
                        : <button className="min-h-11 font-bold text-sm text-[#6854c6] dark:text-violet-300 hover:underline" onClick={() => {
                            if (window.confirm('¿Restablecer la demo y borrar todos los cambios de prueba?')) resetDemo();
                        }}>Restablecer demo</button>}
                </section>}
                <button
                    onClick={handleLogout}
                    className="w-full py-4 rounded-xl bg-rose-100/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold hover:bg-rose-200/60 transition-colors flex items-center justify-center gap-2"
                >
                    <LogOut aria-hidden="true" size={18} />
                    {isLocal ? 'Salir del modo local' : isDemo ? 'Salir de la demo' : 'Cerrar sesión'}
                </button>
            </main>

            {babyToDelete && (
                <Dialog title="¿Eliminar perfil?" close={() => { if (!deleting) setBabyToDelete(null); }}>
                    <p className="my-4 leading-6 break-words">
                        Se eliminarán el perfil de <strong>{babyToDelete.name}</strong> y todos sus registros. Esta acción es permanente.
                    </p>
                    <div className="flex gap-2 justify-end flex-wrap">
                        <button disabled={deleting} onClick={() => setBabyToDelete(null)}
                            className="px-4 py-3 min-h-11 font-bold rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                            Cancelar
                        </button>
                        <button disabled={deleting} onClick={confirmDelete}
                            className="px-4 py-3 min-h-11 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl">
                            {deleting ? 'Eliminando…' : 'Sí, eliminar perfil'}
                        </button>
                    </div>
                </Dialog>
            )}
        </div>
    );
}
