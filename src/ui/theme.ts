import { PALETTE } from '../render/palette';

/**
 * Exposes the palette's UI colors as CSS variables (`--ui-*`) for styling the
 * DOM UI. Idempotent: every UI module may call it.
 */
export function applyUiColors() {
  const s = document.documentElement.style;
  s.setProperty('--ui-bg', PALETTE.uiBg);
  s.setProperty('--ui-bg-alpha', PALETTE.uiBgAlpha);
  s.setProperty('--ui-border', PALETTE.uiBorder);
  s.setProperty('--ui-border-light', PALETTE.uiBorderLight);
  s.setProperty('--ui-text', PALETTE.uiText);
  s.setProperty('--ui-accent', PALETTE.uiAccent);
  s.setProperty('--ui-card', PALETTE.uiCard);
  s.setProperty('--ui-card-hover', PALETTE.uiCardHover);
  s.setProperty('--ui-error', PALETTE.uiError);
  s.setProperty('--ui-credits', PALETTE.uiCredits);
}
