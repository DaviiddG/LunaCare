import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Camera, HardDrive, LoaderCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBabies } from '../hooks/useBabies';
import { dbHelpers } from '../lib/db';
import { isDemo, isLocal, exitDemo } from '../lib/demo';
import { compactAvatar } from '../lib/avatar';
import { babyAvatarUrl } from '../lib/utils';

const inputStyle = 'mt-2 w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 h-12 text-base font-medium focus:border-[#6854c6] focus:outline-none focus:ring-2 focus:ring-[#6854c6]/20';

export function AddBabyPage() {
    const { user } = useAuth();
    const { babies, fetchBabies, setSelectedBaby } = useBabies();
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [gender, setGender] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [imagePreview, setImagePreview] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const firstLocal = isDemo && babies.length === 0;

    const previewPhoto = () => {
        const file = fileInputRef.current?.files?.[0];
        if (!file) return setImagePreview('');
        const reader = new FileReader();
        reader.onload = () => setImagePreview(String(reader.result));
        reader.readAsDataURL(file);
    };

    const handleSave = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!user || saving) return;
        if (!name.trim()) {
            setError('Escribe el nombre o apodo del bebé.');
            return;
        }
        const form = new FormData(event.currentTarget);
        setSaving(true);
        setError(null);
        try {
            const photo = fileInputRef.current?.files?.[0];
            const avatar_url = photo ? await compactAvatar(photo) : '';
            const { data, error } = await dbHelpers.upsertBabyProfile({
                user_id: user.id,
                name: name.trim(),
                birth_date: String(form.get('birthDate')),
                weight: Number(form.get('weight')),
                height: Number(form.get('height')),
                gender,
                avatar_url,
            });
            if (error) {
                setError(error.code === 'LOCAL' ? error.message : 'No pudimos crear el perfil. Revisa la conexión e inténtalo de nuevo.');
                return;
            }
            await fetchBabies();
            if (data?.[0]) setSelectedBaby(data[0]);
            navigate('/', { replace: true });
        } catch {
            setError('No pudimos guardar los datos. Comprueba la foto y vuelve a intentarlo.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f8f8fd] dark:bg-[#13131f] text-[#292644] dark:text-slate-100 px-4 py-6 sm:py-10 font-['Plus_Jakarta_Sans',sans-serif]">
            <div className="max-w-lg mx-auto">
                <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 text-sm font-semibold text-[#6854c6] dark:text-violet-300 hover:underline"
                    onClick={() => firstLocal ? exitDemo() : navigate(babies.length ? '/' : '/settings')}
                >
                    <ArrowLeft size={18} aria-hidden="true" />
                    {firstLocal ? 'Volver al acceso' : babies.length ? 'Volver al inicio' : 'Configuración'}
                </button>
                <form onSubmit={handleSave} className="mt-3 p-5 sm:p-8 bg-white dark:bg-slate-900 rounded-[20px] shadow-sm">
                    <h1 className="text-[26px] font-bold tracking-tight">{babies.length ? 'Añadir bebé' : 'Crea el perfil de tu bebé'}</h1>
                    <p className="text-sm leading-6 text-[#69677e] dark:text-slate-300 mt-1">
                        Solo necesitas el nombre y la fecha de nacimiento.
                    </p>
                    <div className="flex items-center gap-4 my-6">
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" ref={fileInputRef} onChange={previewPhoto} />
                        <img className="w-20 h-20 rounded-full object-cover" src={imagePreview || babyAvatarUrl(name, gender)} alt="" />
                        <div>
                            <button type="button" onClick={() => fileInputRef.current?.click()}
                                className="flex items-center gap-2 min-h-11 text-sm font-semibold text-[#6854c6] dark:text-violet-300 hover:underline">
                                <Camera size={18} aria-hidden="true" /> {imagePreview ? 'Cambiar foto' : 'Añadir foto'}
                            </button>
                            {imagePreview && <button type="button" className="text-sm underline" onClick={() => {
                                if (fileInputRef.current) fileInputRef.current.value = '';
                                setImagePreview('');
                            }}>Quitar foto</button>}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm font-semibold">
                        <label className="col-span-2">Nombre o apodo
                            <input type="text" value={name} required maxLength={80} autoComplete="off"
                                placeholder="Ej. Leo" onChange={e => setName(e.target.value)} className={inputStyle} />
                        </label>
                        <label className="col-span-2 sm:col-span-1">Fecha de nacimiento
                            <input type="date" name="birthDate" required max={format(new Date(), 'yyyy-MM-dd')} className={inputStyle} />
                        </label>
                        <label className="col-span-2 sm:col-span-1">Género
                            <select value={gender} onChange={e => setGender(e.target.value)} className={inputStyle}>
                                <option value="">Sin especificar</option>
                                <option value="niño">Niño</option>
                                <option value="niña">Niña</option>
                                <option value="otro">Otro</option>
                            </select>
                        </label>
                        <label>Peso (kg)
                            <input type="number" name="weight" inputMode="decimal" min="0.01" step="0.01" placeholder="Opcional" className={inputStyle} />
                        </label>
                        <label>Altura (cm)
                            <input type="number" name="height" inputMode="decimal" min="0.1" step="0.1" placeholder="Opcional" className={inputStyle} />
                        </label>
                    </div>
                    {isDemo && <div className="flex gap-3 mt-5 text-sm text-[#69677e] dark:text-slate-300 leading-5">
                        <HardDrive aria-hidden="true" size={18} className="shrink-0 mt-0.5" />
                        <p>{isLocal
                            ? 'Los datos quedan solo en este navegador. Otras personas con acceso pueden verlos y se perderán si borras los datos del sitio.'
                            : 'Estás en la demo. Usa datos ficticios para probar el registro de actividades.'}</p>
                    </div>}
                    {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-300">{error}</p>}
                    <button type="submit" disabled={saving}
                        className="mt-6 w-full rounded-xl bg-[#6854c6] h-12 text-white font-bold hover:bg-[#5845b0] disabled:opacity-60 flex gap-2 items-center justify-center">
                        {saving && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" size={18} />}
                        {saving ? 'Guardando…' : 'Crear perfil'}
                    </button>
                </form>
            </div>
        </div>
    );
}
