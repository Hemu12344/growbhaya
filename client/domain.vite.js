import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
 plugins:[react(),tailwindcss()],publicDir:false,
 define:{'import.meta.env.VITE_API_URL':JSON.stringify('/api')},
 build:{outDir:'dist/domain',rollupOptions:{input:'domain.html'}}
})
