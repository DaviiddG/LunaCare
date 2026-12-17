// Keep new images in the profile row so they share its access rules.
export async function compactAvatar(file: File) {
    // Bound local storage usage even for full-size phone photos.
    const photo = await createImageBitmap(file);
    try {
        const canvas = document.createElement('canvas');
        const size = Math.min(photo.width, photo.height);
        canvas.width = canvas.height = Math.min(size, 256);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No pudimos procesar la foto.');
        context.drawImage(photo, (photo.width - size) / 2, (photo.height - size) / 2,
            size, size, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
        photo.close();
    }
}
