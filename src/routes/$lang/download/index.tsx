import { createFileRoute, redirect } from '@tanstack/react-router'

// Praya is the edition to hand most people, so it's where the bare download
// URL lands.
export const Route = createFileRoute('/$lang/download/')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/$lang/download/$edition',
      params: { lang: params.lang, edition: 'praya' },
    })
  },
})
