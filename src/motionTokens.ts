// Shared motion tokens ("macOS Smoothness" ruleset — see AGENTS.md)

export const SHEET_EASE = [0.32, 0.72, 0, 1] as const;

export const FAST_EASE = [0.22, 1, 0.36, 1] as const;

export const FAST_TRANSITION = {
  duration: 0.18,
  ease: FAST_EASE,
} as const;

export const SHEET_TRANSITION = {
  duration: 0.38,
  ease: SHEET_EASE,
} as const;

export const UI_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
};
