import { getBackAction } from './back-navigation-utils.mjs';

(() => {
  if (window.__chtaBackNavigationInstalled) return;
  window.__chtaBackNavigationInstalled = true;

  const isVisible = element => Boolean(element && !element.classList.contains('hidden'));
  const getState = () => ({
    modalOpen: Boolean(document.querySelector('.modal:not(.hidden)')),
    searchOpen: isVisible(document.querySelector('.search-modal')),
    sidebarOpen: document.querySelector('#sidebar')?.classList.contains('open') || false,
    contextMenuOpen: isVisible(document.querySelector('#contextMenu'))
  });

  const closeCurrentLayer = () => {
    const action = getBackAction(getState());
    if (action === 'close-modal' || action === 'close-search') {
      window.closeModals?.();
      return true;
    }
    if (action === 'close-sidebar') {
      window.closeSidebar?.();
      return true;
    }
    if (action === 'close-context-menu') {
      document.querySelector('#contextMenu')?.classList.add('hidden');
      return true;
    }
    return false;
  };

  // A single history entry lets Android's WebView back gesture close transient UI
  // first. With no transient UI open, the native/browser back action remains intact.
  try {
    history.pushState({ chtaBackGuard: true }, '', location.href);
    window.addEventListener('popstate', () => {
      if (!closeCurrentLayer()) return;
      history.pushState({ chtaBackGuard: true }, '', location.href);
    });
  } catch (error) {
    console.warn('Android back navigation enhancement unavailable:', error);
  }

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    closeCurrentLayer();
  });
})();
