import type { ColorStop } from './colorScale';

type Listener = () => void;

const STORAGE_KEY = 'colormap-registry';

/**
 * Registry for user-defined colormaps persisted in local storage.
 *
 * Manages named custom colormaps as arrays of color stops, normalizing names to
 * lowercase for registration, lookup, and removal. Registered colormaps are
 * saved automatically, restored during construction, and change listeners are
 * notified whenever the registry is modified.
 *
 * Stored data is validated when loaded. Invalid or corrupt persisted data is
 * ignored, and storage-related failures such as quota errors or unavailable
 * local storage are handled silently.
 */
class ColormapRegistry {
    #custom = new Map<string, ColorStop[]>();
    #listeners = new Set<Listener>();

    constructor() {
        this.#load();
    }

    /**
     * Register (or overwrite) a named custom colormap.
     *
     * @param name - The name of the colormap to register.
     * @param stops - The color stops of the colormap.
     */
    register(name: string, stops: ColorStop[]): void {
        const key = name.toLowerCase();
        this.#custom.set(key, stops.map(s => ({ ...s, rgb: s.rgb.slice() })));
        this.#save();
        this.#notify();
    }

    /**
     * Unregister a previously registered custom colormap by name.
     *
     * @param name - The name of the colormap to unregister.
     */
    unregister(name: string): void {
        if (this.#custom.delete(name.toLowerCase())) {
            this.#save();
            this.#notify();
        }
    }

    /**
     *
     */
    names(): string[] {
        return [...this.#custom.keys()];
    }

    /**
     * Lookup a custom colormap by name, returning undefined if not found.
     *
     * @param name - The name of the colormap to retrieve.
     * @return The color stops of the colormap, or undefined if not found.
     */
    get(name: string): ColorStop[] | undefined {
        return this.#custom.get(name.toLowerCase());
    }

    /**
     * Unsubscribe from changes (for the select component).
     *
     * @param fn
     */
    subscribe(fn: Listener): () => void {
        this.#listeners.add(fn);
        return () => this.#listeners.delete(fn);
    }

    /**
     * Notifies registered listeners of changes to the colormap registry.
     *
     * @private
     */
    #notify() {
        for (const fn of this.#listeners) fn();
    }

    /**
     * Saves the current custom colormaps to local storage, normalizing the names
     * to lowercase and ignoring any invalid or corrupt data.
     *
     * @private
     */
    #save() {
        try {
            const data = Object.fromEntries(this.#custom);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
            // ignore quota / private-mode errors
        }
    }

    /**
     * Loads custom colormaps from local storage, validating and normalizing
     * the data before adding them to the registry.
     *
     * @private
     */
    #load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const data = JSON.parse(raw) as Record<string, ColorStop[]>;
            for (const [name, stops] of Object.entries(data)) {
                if (Array.isArray(stops) && stops.every(isColorStop)) {
                    this.#custom.set(name.toLowerCase(), stops);
                }
            }
        } catch {
            // ignore corrupt data
        }
    }
}

/**
 * Determines whether the provided value is a valid color stop object.
 *
 * @param value - The value to check.
 * @return True if the value is a ColorStop; otherwise, false.
 */
function isColorStop(value: unknown): value is ColorStop {
    if (!value || typeof value !== 'object') return false;
    const stop = value as ColorStop;
    return typeof stop.index === 'number'
        && Array.isArray(stop.rgb)
        && stop.rgb.length >= 3
        && stop.rgb.every((c) => typeof c === 'number');
}

/**
 * Registry instance used to manage available colormaps.
 *
 * @type {ColormapRegistry}
 */
export const colormapRegistry = new ColormapRegistry();