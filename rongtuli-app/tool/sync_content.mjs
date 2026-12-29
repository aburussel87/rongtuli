// Copies the texts the website and the app share. Run it after changing frontend/src/content.
import { cpSync } from 'node:fs';
cpSync(new URL('../../frontend/src/content/', import.meta.url), new URL('../assets/content/', import.meta.url), { recursive: true });
