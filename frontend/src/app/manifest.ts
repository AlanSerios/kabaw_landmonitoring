import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KABAW Space',
    short_name: 'KABAW',
    description: 'Field observations, local weather and satellite readings for Mindanao farms.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    orientation: 'portrait',
    shortcuts: [
      {name:'Add field',short_name:'Add field',description:'Choose a crop and mark a farm on the map.',url:'/?action=add',icons:[{src:'/icon-192x192.png',sizes:'192x192'}]},
      {name:'Refresh satellite scan',short_name:'Scan field',description:'Refresh vegetation and surface-water observations.',url:'/?action=scan',icons:[{src:'/icon-192x192.png',sizes:'192x192'}]},
      {name:'Check weather',short_name:'Weather',description:'Open the forecast for your selected field.',url:'/?action=weather',icons:[{src:'/icon-192x192.png',sizes:'192x192'}]},
      {name:'Open main field',short_name:'Main field',description:'View the saved main field on the map.',url:'/?action=main',icons:[{src:'/icon-192x192.png',sizes:'192x192'}]},
      {name:'Add field note',short_name:'Field note',description:'Write an observation from your field.',url:'/?action=note',icons:[{src:'/icon-192x192.png',sizes:'192x192'}]},
    ],
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
