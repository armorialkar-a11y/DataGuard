import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({mode})=>({
  base:'./',
  plugins:[react(),tailwindcss(),{
    name:'source-entry',
    transformIndexHtml:{order:'pre',handler(html:string){
      return html.replace('<link rel="stylesheet" href="./dashboard.css?v=2">','').replace('./dashboard.js?v=2','/main.tsx')
    }}
  }],
  define:{__PAGES__:JSON.stringify(mode==='pages')},
  build:mode==='pages'?{outDir:'pages',rollupOptions:{output:{
    entryFileNames:'dashboard.js',assetFileNames:'dashboard.[ext]'
  }}}:{},
  server:{proxy:{'/api':'http://127.0.0.1:8000'}}
}))
