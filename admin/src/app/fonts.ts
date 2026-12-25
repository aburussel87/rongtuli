/* Copied from frontend/src/app/fonts.ts by scripts/sync-shared.ts. Edit it there. */
import { Inter, Outfit, Plus_Jakarta_Sans, Schibsted_Grotesk, Tiro_Bangla } from 'next/font/google';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
// Other fonts to pick in Settings: fetched only by people who use them.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap', preload: false });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap', preload: false });
const grotesk = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-grotesk', display: 'swap', preload: false });
// Bangla. Not preloaded: a browser fetches it only once there is Bangla on screen.
const tiroBangla = Tiro_Bangla({ subsets: ['bengali'], weight: '400', variable: '--font-tiro-bangla', display: 'swap', preload: false });

/** For <html>: makes every font above available as a variable. */
export const fonts = [jakarta, inter, outfit, grotesk, tiroBangla].map((f) => f.variable).join(' ');
