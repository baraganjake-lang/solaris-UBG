import {CloakPreset} from '../types';

export const SOLARIS_FAVICON_URL =
  '/assets/aistudio/image_af2c75f8-removebg-preview_af27ef64.png';

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const CLOAK_PRESETS: Array<{
  id: CloakPreset;
  label: string;
  title: string;
  icon: string;
}> = [
  {
    id: 'none',
    label: 'Off (Solaris)',
    title: 'Solaris',
    icon: SOLARIS_FAVICON_URL,
  },
  {
    id: 'classroom',
    label: 'Google Classroom',
    title: 'Home',
    icon: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0F9D58"/><rect x="4" y="6" width="24" height="20" rx="2" fill="#188038"/><circle cx="16" cy="14" r="3.5" fill="#fff"/><path d="M10 22c0-2.8 2.7-4.5 6-4.5s6 1.7 6 4.5" fill="#fff"/><rect x="19" y="23" width="6" height="2" fill="#F4B400"/></svg>',
    ),
  },
  {
    id: 'docs',
    label: 'Google Docs',
    title: 'Untitled document - Google Docs',
    icon: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M7 3h12l7 7v19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#4285F4"/><path d="M19 3l7 7h-7V3z" fill="#A1C2FA"/><path d="M10 15h12v2H10zm0 4h12v2H10zm0 4h8v2h-8z" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'drive',
    label: 'Google Drive',
    title: 'My Drive - Google Drive',
    icon: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M11 5h10l9 15-5 8H7l-5-8 9-15z" fill="none"/><polygon points="11,5 21,5 30,20 20,20" fill="#FBBC04"/><polygon points="11,5 2,20 7,28 16,13" fill="#0F9D58"/><polygon points="7,28 25,28 30,20 12,20" fill="#4285F4"/></svg>',
    ),
  },
  {
    id: 'canvas',
    label: 'Canvas',
    title: 'Dashboard',
    icon: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#E13F2B"/><circle cx="16" cy="6" r="2.2" fill="#fff"/><circle cx="16" cy="26" r="2.2" fill="#fff"/><circle cx="6" cy="16" r="2.2" fill="#fff"/><circle cx="26" cy="16" r="2.2" fill="#fff"/><circle cx="9" cy="9" r="2" fill="#fff"/><circle cx="23" cy="9" r="2" fill="#fff"/><circle cx="9" cy="23" r="2" fill="#fff"/><circle cx="23" cy="23" r="2" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'wikipedia',
    label: 'Wikipedia',
    title: 'Wikipedia, the free encyclopedia',
    icon: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#fff"/><text x="16" y="23" font-family="Georgia,serif" font-size="20" font-weight="bold" text-anchor="middle" fill="#111">W</text></svg>',
    ),
  },
];

export function resolveCloakValues(
  preset: CloakPreset,
  customTitle: string,
  customIcon: string,
): {title: string; icon: string} {
  if (preset === 'custom') {
    return {
      title: customTitle.trim() || 'Solaris',
      icon: customIcon.trim() || SOLARIS_FAVICON_URL,
    };
  }
  const found = CLOAK_PRESETS.find((p) => p.id === preset) || CLOAK_PRESETS[0];
  return {title: found.title, icon: found.icon};
}
