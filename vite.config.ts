import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
const base = process.env.VITE_BASE_PATH || '/';
export default defineConfig({base,plugins:[react(),tailwindcss(),VitePWA({registerType:'prompt',includeAssets:['icons/*.png','icons/*.svg'],manifest:{name:'PROJECT ATHLETE',short_name:'ATHLETE',description:'持续进化，突破自我。',lang:'zh-CN',theme_color:'#101311',background_color:'#101311',display:'standalone',start_url:base,scope:base,icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'icons/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},workbox:{globPatterns:['**/*.{js,css,html,svg,png,woff2}'],navigateFallback:'index.html',cleanupOutdatedCaches:true}})],build:{chunkSizeWarningLimit:850}});
