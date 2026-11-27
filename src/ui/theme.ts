export function applyTheme(theme: string): void {
  document.documentElement.dataset.theme = theme;
}
export function applyReducedMotion(on: boolean): void {
  document.documentElement.dataset.reducedMotion = on ? 'true' : 'false';
}
