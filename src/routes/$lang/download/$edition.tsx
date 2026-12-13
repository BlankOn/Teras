import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock'
import { HomeLayout } from 'fumadocs-ui/layouts/home'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { baseOptions, getTranslations } from '@/lib/layout.shared'
import SiteFooter from '@/components/site-footer'
import { DonationDialog } from '@/components/donation-dialog'

// Each tab has its own URL; /$lang/download redirects to the first one.
const EDITIONS = ['praya', 'kde', 'xfce', 'edge', 'edge-monitoring'] as const
type Edition = (typeof EDITIONS)[number]
const isEdition = (value: string): value is Edition =>
  (EDITIONS as ReadonlyArray<string>).includes(value)

export const Route = createFileRoute('/$lang/download/$edition')({
  beforeLoad: ({ params }) => {
    if (!isEdition(params.edition)) throw notFound()
  },
  component: Download,
})

// The rolling release is the one to hand most people; the development builds
// carry a warning explaining what they are, and the Edge editions a plain
// description.
const ROLLING_DIR_URL =
  'https://jahitan.blankonlinux.id/releases/praya/current/'
// Each release renames its image, so the page reads the directory listing to
// find it. This is only the last-known-good answer, used until that listing
// arrives or when it can't be read.
const FALLBACK_ROLLING_ISO_URL = `${ROLLING_DIR_URL}blankon-sinambung-26.09-verbeek-amd64.iso`

type RollingRelease = { isoUrl: string; sha256sumUrl: string }

const FALLBACK_ROLLING: RollingRelease = {
  isoUrl: FALLBACK_ROLLING_ISO_URL,
  sha256sumUrl: `${FALLBACK_ROLLING_ISO_URL}.sha256sum`,
}

// Picks the image out of nginx's autoindex page, along with whichever
// checksum name sits beside it - older releases dropped the .iso before
// .sha256sum, newer ones keep it.
function parseRollingListing(html: string): RollingRelease | undefined {
  const hrefs = [...html.matchAll(/href="([^"?/]+)"/g)].map((m) => m[1])
  const iso = hrefs.find((h) => h.endsWith('.iso') && h.includes('amd64'))
  if (!iso) return undefined
  const sha256sum =
    [`${iso}.sha256sum`, `${iso.replace(/\.iso$/, '')}.sha256sum`].find((h) =>
      hrefs.includes(h),
    ) ?? `${iso}.sha256sum`
  return {
    isoUrl: new URL(iso, ROLLING_DIR_URL).href,
    sha256sumUrl: new URL(sha256sum, ROLLING_DIR_URL).href,
  }
}

// Undefined while the listing is still being read.
function useRollingRelease() {
  const [release, setRelease] = useState<RollingRelease>()

  useEffect(() => {
    const controller = new AbortController()
    let unmounted = false
    const timeout = setTimeout(() => controller.abort(), 8000)
    fetch(ROLLING_DIR_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.text()
      })
      .then((html) => setRelease(parseRollingListing(html) ?? FALLBACK_ROLLING))
      .catch((err: unknown) => {
        // Leaving the page isn't a failure worth reporting; a timeout is.
        if (unmounted) return
        console.error('Could not read the rolling release listing:', err)
        setRelease(FALLBACK_ROLLING)
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      unmounted = true
      controller.abort()
    }
  }, [])

  return release
}

const EDGE_ISO_URL =
  'https://jahitan.blankonlinux.id/releases/edge/current/blankon-live-image-edge-amd64.hybrid.iso'

const EDGE_MONITORING_ISO_URL =
  'https://jahitan.blankonlinux.id/releases/edge-monitor/current/blankon-live-image-edge-monitoring-amd64.hybrid.iso'

// Each desktop edition's development build sits in its own directory under
// the same layout.
const developmentIsoUrl = (edition: 'praya' | 'kde' | 'xfce') =>
  `https://jahitan.blankonlinux.id/development/${edition}/release-candidate/current/blankon-live-image-${edition}-amd64.hybrid.iso`

// Each build names its own image, so the filename shown comes off the URL
// rather than from one constant shared by every tab.
const isoFilename = (isoUrl: string) => isoUrl.split('/').pop() ?? ''
// zsync speaks plain HTTP only, so the command gets an http:// URL even though
// every link on this page stays on https.
const zsyncUrl = (isoUrl: string) =>
  `${isoUrl.replace(/^https:\/\//, 'http://')}.zsync`

function DownloadIcon({ className }: { className: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 4v11"
      />
    </svg>
  )
}

// The download card and its file details. Every tab is the same panel, only
// the image they point at - and the text above it - differ.
function ReleasePanel({
  d,
  isoUrl,
  sha256sumUrl,
  releaseValue,
  description,
  warning,
  zsync,
  about,
  onDownload,
}: {
  d: ReturnType<typeof getTranslations>['downloadPage']
  isoUrl: string
  sha256sumUrl: string
  releaseValue: string
  // Says what the image is, for one that needs no caution.
  description?: string
  // One paragraph per entry.
  warning?: Array<string>
  // Only the build that moves every day is worth following with zsync.
  zsync?: boolean
  // A longer write-up of the edition, read before the download card.
  about?: ReactNode
  onDownload: () => void
}) {
  const filename = isoFilename(isoUrl)

  return (
    <>
      {description && (
        <p className="mt-6 text-sm text-fd-muted-foreground">{description}</p>
      )}

      {about}

      {warning && (
        <div className="mt-6 space-y-2 rounded-lg border border-yellow-400/40 bg-yellow-400/10 px-4 py-3 text-sm text-yellow-700 dark:text-yellow-300">
          {warning.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      )}

      <div className="mt-6 rounded-xl border border-fd-border bg-fd-card p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-fd-primary/10 text-2xl">
            💿
          </div>
          <div className="min-w-0">
            <p className="truncate font-mono text-sm font-medium">{filename}</p>
            <p className="text-xs text-fd-muted-foreground">{d.typeValue}</p>
          </div>
        </div>

        <a
          href={isoUrl}
          onClick={(e) => {
            // A middle or modified click opens a tab or saves elsewhere rather
            // than starting the download here, so there's nothing to follow up.
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
            onDownload()
          }}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-fd-primary px-6 py-2.5 text-sm font-medium text-fd-primary-foreground transition-colors hover:bg-fd-primary/90"
        >
          <DownloadIcon className="h-4 w-4" />
          {d.downloadButton}
        </a>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-fd-muted-foreground">
          {d.fileDetails}
        </h2>
        <dl className="divide-y divide-fd-border rounded-lg border border-fd-border text-sm">
          <div className="flex justify-between gap-4 px-4 py-2.5">
            <dt className="shrink-0 text-fd-muted-foreground">{d.filename}</dt>
            {/* Release image names are long enough to wrap on a phone, so the
                value breaks anywhere rather than pushing into its label. */}
            <dd className="break-all text-right font-mono">{filename}</dd>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <dt className="text-fd-muted-foreground">{d.architecture}</dt>
            <dd className="font-mono">amd64</dd>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <dt className="text-fd-muted-foreground">{d.type}</dt>
            <dd>{d.typeValue}</dd>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <dt className="text-fd-muted-foreground">{d.releaseType}</dt>
            <dd>{releaseValue}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="shrink-0 text-fd-muted-foreground">{d.checksum}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <a
                href={sha256sumUrl}
                className="flex shrink-0 items-center gap-1 rounded border border-fd-border px-2 py-0.5 text-xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
                download
              >
                <DownloadIcon className="h-3 w-3" />
                <span>Download</span>
              </a>
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-fd-muted-foreground">
          {d.checksumNote}
        </p>
      </div>

      {zsync && (
        <div className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-fd-muted-foreground">
            {d.zsync}
          </h2>
          <p className="text-sm text-fd-muted-foreground">{d.zsyncNote}</p>
          {/* The wiki's own code block, so the command gets the same copy
              button - and scrolls in place rather than wrapping mid-URL. */}
          <CodeBlock className="mt-3">
            {/* The viewport only pads top and bottom - in the wiki the sides
                are padded by the highlighted line itself, which plain text
                has none of. */}
            <Pre>
              <code className="px-4">zsync {zsyncUrl(isoUrl)}</code>
            </Pre>
          </CodeBlock>
        </div>
      )}
    </>
  )
}

// Renders `backtick` spans in translated text as inline code.
function withInlineCode(text: string) {
  return text.split('`').map((part, i) =>
    i % 2 ? (
      <code
        key={i}
        className="rounded bg-fd-muted px-1 py-0.5 font-mono text-[0.85em] text-fd-foreground"
      >
        {part}
      </code>
    ) : (
      part
    ),
  )
}

function EdgeMonitoringAbout({
  s,
}: {
  s: ReturnType<typeof getTranslations>['downloadPage']['edgeMonitoring']
}) {
  return (
    <div className="mt-6 space-y-3 text-sm text-fd-muted-foreground">
      <p>{withInlineCode(s.setup)}</p>
      <p>{s.servicesHeading}</p>
      <ul className="list-disc space-y-1 pl-5">
        {s.services.map(({ name, text }) => (
          <li key={name}>
            <span className="font-medium text-fd-foreground">{name}</span>:{' '}
            {text}
          </li>
        ))}
      </ul>
      {s.closing.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  )
}

// Stands in for the download card while the release listing is read, sized
// like it so the page doesn't jump when the real one arrives.
function RollingPending({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-6 rounded-xl border border-fd-border bg-fd-card p-6"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-fd-primary/10">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-fd-primary border-t-transparent" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium">{message}</p>
          <div className="h-3 w-2/3 animate-pulse rounded bg-fd-muted" />
        </div>
      </div>
      <div className="mt-5 h-10 w-full animate-pulse rounded-md bg-fd-muted" />
    </div>
  )
}

function Download() {
  const { lang } = Route.useParams()
  const t = getTranslations(lang)
  const d = t.downloadPage
  const rolling = useRollingRelease()

  const { edition } = Route.useParams()
  // beforeLoad has already turned anything else away.
  const tab = edition as Edition
  // Only Praya has a rolling release so far; the other desktops ship their
  // development build alone.
  const [prayaChannel, setPrayaChannel] = useState<'rolling' | 'development'>(
    'rolling',
  )
  const [donationOpen, setDonationOpen] = useState(false)
  const donationTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(donationTimer.current), [])

  // Asked on every download, not just the first.
  const askForDonation = () => {
    clearTimeout(donationTimer.current)
    // Give the browser a moment to pick up the download first, so the
    // dialog lands on a download already in progress rather than racing it.
    donationTimer.current = setTimeout(() => setDonationOpen(true), 1000)
  }

  const tabs = [
    { id: 'praya' as const, label: d.prayaTab },
    { id: 'kde' as const, label: d.kdeTab },
    { id: 'xfce' as const, label: d.xfceTab },
    { id: 'edge' as const, label: d.edgeTab },
    { id: 'edge-monitoring' as const, label: d.edgeMonitoringTab },
  ]

  const prayaChannels = [
    { id: 'rolling' as const, label: d.rollingTab },
    { id: 'development' as const, label: d.developmentTab },
  ]

  const developmentPanel = (desktop: 'praya' | 'kde' | 'xfce') => {
    const isoUrl = developmentIsoUrl(desktop)
    return (
      <ReleasePanel
        d={d}
        isoUrl={isoUrl}
        sha256sumUrl={`${isoUrl}.sha256sum`}
        releaseValue={d.releaseTypeValue}
        warning={[
          d.dailyBuildWarning,
          d.dailyBuildRepo,
          d.dailyBuildContribute,
        ]}
        zsync
        onDownload={askForDonation}
      />
    )
  }

  return (
    <HomeLayout {...baseOptions(lang)}>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-16">
        <h1 className="text-3xl font-bold">{d.title}</h1>
        <p className="mt-3 text-fd-muted-foreground">{d.subtitle}</p>

        <div
          role="tablist"
          // On narrow phones the row scrolls on its own rather than widening
          // the page. The rule underneath is an inset shadow because a
          // scrolling row would clip a tab hanging over a real border.
          className="mt-8 flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-fd-border)] [scrollbar-width:none]"
        >
          {tabs.map(({ id, label }) => (
            <Link
              key={id}
              to="/$lang/download/$edition"
              params={{ lang, edition: id }}
              // Switching tabs shouldn't throw the reader back to the top.
              resetScroll={false}
              role="tab"
              aria-selected={tab === id}
              // The selected tab draws its underline over the rule, so the
              // panel below reads as hanging off it.
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 sm:px-4 text-sm font-medium transition-colors ${
                tab === id
                  ? 'border-fd-primary text-fd-foreground'
                  : 'border-transparent text-fd-muted-foreground hover:text-fd-foreground'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {tab === 'praya' && (
          <>
            {/* A second, smaller switch, so it reads as part of the Praya tab
                rather than as more tabs. */}
            <div className="mt-6 inline-flex self-start rounded-lg border border-fd-border p-1">
              {prayaChannels.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={prayaChannel === id}
                  onClick={() => setPrayaChannel(id)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    prayaChannel === id
                      ? 'bg-fd-primary/10 text-fd-foreground'
                      : 'text-fd-muted-foreground hover:text-fd-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {prayaChannel === 'development' ? (
              developmentPanel('praya')
            ) : rolling ? (
              <ReleasePanel
                d={d}
                isoUrl={rolling.isoUrl}
                sha256sumUrl={rolling.sha256sumUrl}
                releaseValue={d.rollingReleaseValue}
                onDownload={askForDonation}
              />
            ) : (
              <RollingPending message={d.rollingChecking} />
            )}
          </>
        )}
        {tab === 'kde' && developmentPanel('kde')}
        {tab === 'xfce' && developmentPanel('xfce')}
        {tab === 'edge' && (
          <ReleasePanel
            d={d}
            isoUrl={EDGE_ISO_URL}
            sha256sumUrl={`${EDGE_ISO_URL}.sha256sum`}
            releaseValue={d.rollingReleaseValue}
            description={d.edgeDescription}
            onDownload={askForDonation}
          />
        )}
        {tab === 'edge-monitoring' && (
          <ReleasePanel
            d={d}
            isoUrl={EDGE_MONITORING_ISO_URL}
            sha256sumUrl={`${EDGE_MONITORING_ISO_URL}.sha256sum`}
            releaseValue={d.rollingReleaseValue}
            description={d.edgeMonitoring.intro}
            about={<EdgeMonitoringAbout s={d.edgeMonitoring} />}
            onDownload={askForDonation}
          />
        )}
      </main>
      <DonationDialog
        open={donationOpen}
        onClose={() => setDonationOpen(false)}
        lang={lang}
        s={d.donation}
      />
      <SiteFooter lang={lang} />
    </HomeLayout>
  )
}
