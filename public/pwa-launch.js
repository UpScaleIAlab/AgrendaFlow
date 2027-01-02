(() => {
  const offlineMessage = document.getElementById('offline-message');
  const title = document.getElementById('launch-title');
  const copy = document.getElementById('launch-copy');
  let navigating = false;

  const openAgenda = () => {
    if (navigating) return;
    if (!navigator.onLine) {
      if (offlineMessage) offlineMessage.style.display = 'block';
      if (title) title.textContent = 'Sin conexión';
      if (copy) copy.textContent = 'FM Digital Growth necesita internet para sincronizar tu agenda.';
      return;
    }

    navigating = true;
    if (title) title.textContent = 'Preparando tu agenda...';
    window.setTimeout(() => {
      window.location.replace('/dashboard');
    }, 180);
  };

  if (document.readyState === 'complete') openAgenda();
  else window.addEventListener('load', openAgenda, { once: true });

  window.addEventListener('online', openAgenda);
})();
