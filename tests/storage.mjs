// Each node:test file runs in an isolated process, like a fresh browser tab.
export function openTab(mode) {
    class Storage {
        getItem(key) { return this[key] ?? null; }
        setItem(key, value) { this[key] = String(value); }
        removeItem(key) { delete this[key]; }
    }
    const sessionStorage = new Storage();
    sessionStorage.setItem('lunacare:demo', mode);
    const localStorage = new Storage();
    Object.defineProperties(globalThis, {
        localStorage: { value: localStorage, configurable: true },
        sessionStorage: { value: sessionStorage, configurable: true },
        window: { value: { location: { replace(path) { this.pathname = path; } } } },
    });
    return localStorage;
}
