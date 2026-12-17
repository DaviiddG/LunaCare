import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function babyAvatarUrl(name: string, gender?: string): string {
    // Only a palette index enters the illustration, never personal data.
    const colors = ['#ede5ff', '#ffe3d6', '#d9eee9', '#f8dce7', '#deeaff'];
    const seed = Array.from(name + (gender ?? '')).reduce((value, char) => value + char.charCodeAt(0), 0);
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
        <rect width="96" height="96" fill="${colors[seed % colors.length]}"/>
        <path d="M6 96a43 32 0 0 1 84 0" fill="#9981da"/>
        <circle cx="19" cy="52" r="8" fill="#f6be9a"/><circle cx="77" cy="52" r="8" fill="#f6be9a"/>
        <ellipse cx="48" cy="49" rx="30" ry="29" fill="#ffd4af"/>
        <g fill="#563641"><ellipse cx="36" cy="49" rx="3" ry="4"/><ellipse cx="60" cy="49" rx="3" ry="4"/></g>
        <g fill="#ed9588"><ellipse cx="29" cy="57" rx="5" ry="3"/><ellipse cx="67" cy="57" rx="5" ry="3"/></g>
        <g stroke="#704348" fill="none" stroke-linecap="round">
            <path d="M42 61q6 7 12 0" stroke-width="3"/>
            <path d="M48 32c-11-1-9-14 2-16 11-2 17 6 17 6M45 21q0-9-8-9" stroke-width="4"/>
        </g>
        <path d="M32 76q8 19 16 6 8 13 16-6-16 7-32 0" fill="#fff"/>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artwork);
}

export function getBabyAvatarUrl(avatarUrl: string | null | undefined, name: string, gender?: string): string {
    const fallback = babyAvatarUrl(name, gender);
    if (!avatarUrl) return fallback;
    const cleanUrl = avatarUrl.trim();
    if (cleanUrl === '' || cleanUrl === 'null' || cleanUrl === 'undefined' || cleanUrl.includes('api.dicebear.com')) return fallback;
    // If it's a broken supabase storage URL without a filename
    if (cleanUrl.includes('/storage/v1/object/public/avatars/') && (cleanUrl.endsWith('/') || cleanUrl.split('/').pop() === '')) {
        return fallback;
    }
    return cleanUrl;
}

