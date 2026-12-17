import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function customBabyPhoto(avatarUrl?: string | null) {
    const url = avatarUrl?.trim();
    if (!url || url === 'null' || url === 'undefined' || url.includes('api.dicebear.com')) return;
    if (url.includes('/storage/v1/object/public/avatars/') && url.endsWith('/')) return;
    return url;
}
