export const DESKTOP_READER = '(min-width: 1120px)';
export const routeFromHash = hash => {
  const page = typeof hash === 'string' ? hash.slice(1) : '';
  return ['home','reader','library','vocabulary','saved','progress'].includes(page) ? page : 'home';
};
export const isDesktopReader = (page, immersive, wide) => page === 'reader' && !immersive && wide;

export function readingKeys(event, context) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  const editing = event.target?.closest?.('input,select,textarea,summary,button,a,[contenteditable]');
  if (!context.overlay && !editing && !context.scrolling && ['ArrowRight','ArrowLeft'].includes(event.key)) {
    return event.key === 'ArrowRight' ? 'next' : 'previous';
  }
  return null;
}
