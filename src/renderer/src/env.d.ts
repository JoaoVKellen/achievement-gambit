/// <reference types="vite/client" />
declare module '*.css'

// versão leve do hls.js (sem legendas nem DRM): mesmos tipos da versão completa
declare module 'hls.js/light' {
  export * from 'hls.js'
  export { default } from 'hls.js'
}
