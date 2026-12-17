import { isDemo, preferences } from './demo';
import { supabase } from './supabase';

const errors: Record<number, string> = {
    400: 'Revisa el texto o la imagen e inténtalo de nuevo.',
    401: 'Vuelve a iniciar sesión para hacer consultas con IA.',
    413: 'El archivo es demasiado grande. Elige una imagen de hasta 2 MB.',
    422: 'Luna no pudo responder esa pregunta. Intenta formularla de otra manera.',
    429: 'Se alcanzó el límite gratuito de Gemini. Inténtalo más tarde. La bitácora sigue disponible.',
    503: 'Las consultas con IA no están disponibles ahora. Puedes seguir usando la bitácora.',
};

// Only the explicit general-question mode reaches Gemini. Never include
// conversation history, automatically generated prompts or health records.
export async function askGemini(
    message: string,
    image: { base64: string; mimeType: string } | null,
    signal: AbortSignal,
): Promise<string> {
    if (isDemo) throw new Error('La bitácora local no usa Gemini.');
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error(errors[401]);

    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        signal,
        body: JSON.stringify({
            message,
            image: image ? { data: image.base64, mimeType: image.mimeType } : undefined,
            personality: preferences.getItem('luna_profile'),
            frequency: preferences.getItem('luna_frequency'),
        }),
    }).catch(() => null);
    if (!response) throw new Error('No pudimos conectar con Luna. Revisa la conexión e inténtalo de nuevo.');
    const result = await response.json().catch(() => null);
    if (!response.ok || typeof result?.text !== 'string' || !result.text.trim()) {
        throw new Error(errors[response.status] || 'Luna no pudo responder. Inténtalo más tarde o usa la bitácora.');
    }
    return result.text;
}
