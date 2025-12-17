import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        services: resolve(__dirname, 'services.html'),
        about: resolve(__dirname, 'about.html'),
        contact: resolve(__dirname, 'contact.html'),
        schedule: resolve(__dirname, 'schedule.html'),
        terms: resolve(__dirname, 'terms.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        drainCleaning: resolve(__dirname, 'drain-cleaning.html'),
        sewerLineCleaning: resolve(__dirname, 'sewer-line-cleaning.html'),
        hydroJetting: resolve(__dirname, 'hydro-jetting.html'),
        sewerCameraInspection: resolve(__dirname, 'sewer-camera-inspection.html'),
        clogRemoval: resolve(__dirname, 'clog-removal.html'),
        rootIntrusionRemoval: resolve(__dirname, 'root-intrusion-removal.html'),
        emergencyDrainCleaning: resolve(__dirname, 'emergency-drain-cleaning.html'),
        kitchenDrainCleaning: resolve(__dirname, 'kitchen-drain-cleaning.html'),
        bathroomDrainCleaning: resolve(__dirname, 'bathroom-drain-cleaning.html'),
        commercialDrainCleaning: resolve(__dirname, 'commercial-drain-cleaning.html'),
        palmSprings: resolve(__dirname, 'palm-springs.html'),
        palmDesert: resolve(__dirname, 'palm-desert.html'),
        cathedralCity: resolve(__dirname, 'cathedral-city.html'),
        ranchoMirage: resolve(__dirname, 'rancho-mirage.html'),
        indianWells: resolve(__dirname, 'indian-wells.html'),
        laQuinta: resolve(__dirname, 'la-quinta.html'),
        indio: resolve(__dirname, 'indio.html'),
        coachella: resolve(__dirname, 'coachella.html'),
        desertHotSprings: resolve(__dirname, 'desert-hot-springs.html'),
        bermudaDunes: resolve(__dirname, 'bermuda-dunes.html'),
        thousandPalms: resolve(__dirname, 'thousand-palms.html'),
        morongoValley: resolve(__dirname, 'morongo-valley.html'),
        yuccaValley: resolve(__dirname, 'yucca-valley.html'),
      },
    },
  },
});
