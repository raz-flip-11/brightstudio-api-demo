import type { CSSProperties } from 'react';

// Client branding comes only from the link, built on the /sales page:
// /?name=Acme&logo=https://…&brand=ff5a36&sidebar=1d1d1f&accent=ffb800 (colors without "#").
export type Branding = { name: string; logo: string; brand: string; sidebar: string; accent: string };

export const EMPTY_BRANDING: Branding = { name: '', logo: '', brand: '', sidebar: '', accent: '' };
const KEYS = ['name', 'logo', 'brand', 'sidebar', 'accent'] as const;

export const isHex = (value: string) => /^#?[0-9a-f]{6}$/i.test(value);
const hex = (value: string) => `#${value.replace(/^#/, '')}`;

export function brandingFromLink(search: string): Branding {
  const params = new URLSearchParams(search);
  const get = (key: string) => (params.get(key) ?? '').trim();
  return {
    name: get('name').slice(0, 60),
    logo: /^https?:\/\//i.test(get('logo')) ? get('logo') : '',
    brand: isHex(get('brand')) ? hex(get('brand')) : '',
    sidebar: isHex(get('sidebar')) ? hex(get('sidebar')) : '',
    accent: isHex(get('accent')) ? hex(get('accent')) : '',
  };
}

export function brandingLink(b: Branding, origin = window.location.origin): string {
  const params = new URLSearchParams();
  for (const key of KEYS) {
    const value = b[key].trim();
    if (!value) continue;
    if (key === 'name' || key === 'logo') params.set(key, value);
    else if (isHex(value)) params.set(key, value.replace(/^#/, ''));
  }
  const query = params.toString();
  return `${origin}/${query ? `?${query}` : ''}`;
}

// Overrides the theme variables in styles.css; unset colors keep the Bright Studio look.
export function brandStyle(b: Branding): CSSProperties {
  const style: Record<string, string> = {};
  if (b.brand) {
    style['--brand'] = b.brand;
    style['--brand-hover'] = `color-mix(in srgb, ${b.brand} 82%, black)`;
    style['--brand-tint'] = `color-mix(in srgb, ${b.brand} 9%, white)`;
    style['--focus'] = `0 0 0 3px color-mix(in srgb, ${b.brand} 28%, transparent)`;
  }
  if (b.sidebar) style['--sidebar'] = b.sidebar;
  if (b.accent) style['--sun'] = b.accent;
  return style as CSSProperties;
}
