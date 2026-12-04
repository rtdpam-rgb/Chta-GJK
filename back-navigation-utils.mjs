export function getBackAction(state = {}) {
  if (state.modalOpen) return 'close-modal';
  if (state.searchOpen) return 'close-search';
  if (state.sidebarOpen) return 'close-sidebar';
  if (state.contextMenuOpen) return 'close-context-menu';
  return 'exit';
}
