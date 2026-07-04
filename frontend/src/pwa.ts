import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm('Une nouvelle version est disponible. Actualiser ?')) {
      updateSW(true);
    }
  },
  onOfflineReady() {
    console.log('Application prête pour une utilisation hors ligne');
  },
});
