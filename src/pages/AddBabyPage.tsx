import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ArrowRight, Camera, HardDrive, LoaderCircle, Star } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBabies } from '../hooks/useBabies';
import { dbHelpers } from '../lib/db';
import { isDemo, isLocal, exitDemo } from '../lib/demo';
import { compactAvatar } from '../lib/avatar';
import { BabyAvatar, GenderChoice } from '../components/BabyAvatar';
import { Brand } from '../components/Brand';
import './profile.css';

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
        <main className="profile-page">
            <div className="profile-stage" data-gender={gender || 'bebé'}>
                <header>
                    <Brand />
                    <button className="lc-text" type="button"
                        onClick={() => firstLocal ? exitDemo() : navigate(babies.length ? '/' : '/settings')}>
                        <ArrowLeft size={17} />
                        {firstLocal ? 'Volver al acceso' : babies.length ? 'Volver al inicio' : 'Ajustes'}
                    </button>
                </header>
                <div className="profile-preview">
                    <div className="profile-orbit">
                        {[0, 1, 2].map(star => <Star aria-hidden="true" key={gender + star} />)}
                        <BabyAvatar photo={imagePreview} gender={gender} animate />
                    </div>
                    <p>{name.trim() || 'Tu bebé'}</p>
                    <input type="file" aria-label="Foto del bebé" accept="image/png,image/jpeg,image/webp" hidden ref={fileInputRef} onChange={previewPhoto} />
                    <button type="button" className="profile-camera" onClick={() => fileInputRef.current?.click()}>
                        <Camera size={18} />{imagePreview ? 'Cambiar foto' : 'Añadir foto'}
                    </button>
                    {imagePreview && <button type="button" className="profile-remove" onClick={() => {
                        if (fileInputRef.current) fileInputRef.current.value = '';
                        setImagePreview('');
                    }}>Quitar foto</button>}
                </div>
            </div>
            <div className="profile-sheet">
                <form onSubmit={handleSave}>
                    <header>
                        <h1>{babies.length ? 'Añadir bebé' : 'Crea el perfil de tu bebé'}</h1>
                        <p>Solo necesitas el nombre y la fecha de nacimiento.</p>
                    </header>
                    <label className="profile-field">Nombre o apodo
                        <input type="text" value={name} required maxLength={80} autoComplete="off"
                            placeholder="Ej. Leo" onChange={e => setName(e.target.value)} />
                    </label>
                    <label className="profile-field">Fecha de nacimiento
                        <input type="date" name="birthDate" required max={format(new Date(), 'yyyy-MM-dd')} />
                    </label>
                    <GenderChoice value={gender} onChange={setGender} />
                    <div className="profile-stats">
                        <label className="profile-field">Peso (kg)
                            <input type="number" name="weight" inputMode="decimal" min="0.01" step="0.01" placeholder="Opcional" />
                        </label>
                        <label className="profile-field">Altura (cm)
                            <input type="number" name="height" inputMode="decimal" min="0.1" step="0.1" placeholder="Opcional" />
                        </label>
                    </div>
                    {isDemo && <div className="profile-note">
                        <HardDrive aria-hidden="true" size={18} className="shrink-0" />
                        <p>{isLocal
                            ? 'Los datos quedan solo en este navegador. Otras personas con acceso pueden verlos y se perderán si borras los datos del sitio.'
                            : 'Estás en la demo. Usa datos ficticios para probar el registro de actividades.'}</p>
                    </div>}
                    {error && <p role="alert">{error}</p>}
                    <button type="submit" disabled={saving} className="lc-button">
                        {saving ? <><LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" size={18} />Guardando…</>
                            : <>Crear perfil<ArrowRight size={18} /></>}
                    </button>
                </form>
            </div>
        </main>
    );
}
