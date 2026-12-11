import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { CalendarDays, Download, ExternalLink as ExternalLinkIcon, Images, Maximize2 } from 'lucide-react';
import { useApi } from '../lib/api';
import { useSite } from '../lib/site';
import { t } from '../lib/i18n';
import { formatDate, validMedia } from '../lib/format';
import {
  Container,
  ContentPanel,
  DownloadList,
  EmptyState,
  ErrorState,
  GradientText,
  PageHeader,
  Pagination,
  PanelSection,
  RichText,
  Section,
  SectionHeading,
  ViewToggle,
} from '../components/Primitives';
import { DetailSkeleton, ListSkeleton } from '../components/PageSkeletons';
import {
  AlbumCard,
  DownloadRow,
  GalleryGrid,
  Lightbox,
  PostCard,
  VideoCard,
  VideoPlayerModal,
} from '../components/Cards';
import { useViewMode } from '../lib/view';
import NotFound from './NotFound';
import type { Album, DownloadItem, MediaPost, MediaPostType, Paged, PressRelease, VideoItem } from '../lib/types';

const POST_TYPES: { type: MediaPostType; key: string }[] = [
  { type: 'news', key: 'news' },
  { type: 'press-release', key: 'pressReleases' },
  { type: 'statement', key: 'statements' },
  { type: 'interview', key: 'interviews' },
  { type: 'speech', key: 'speeches' },
];

/**
 * Title of a Media Centre category page. These pages have no page banner, so
 * this is the page heading, centred between two short accent rules.
 */
function MediaHeading({ title }: { title: string }) {
  return (
    <div className="mb-3 flex items-center justify-center gap-2 sm:mb-6 sm:gap-3 md:mb-8">
      <span className="h-px w-6 shrink-0 bg-magenta-300 sm:w-12" aria-hidden="true" />
      <h1 className="min-w-0 text-center type-heading text-plum-800 [overflow-wrap:anywhere]">
        <GradientText>{title}</GradientText>
      </h1>
      <span className="h-px w-6 shrink-0 bg-magenta-300 sm:w-12" aria-hidden="true" />
    </div>
  );
}

/* ---------------- post listings ---------------- */

export function MediaList() {
  const { type } = useParams();
  const { pageTitle } = useSite();
  const [page, setPage] = useState(1);
  const { view } = useViewMode();

  const known = POST_TYPES.find((p) => p.type === type);
  // The News page is the full list behind the home "Latest News" band, which
  // mixes every post type (news, statements, interviews…), so it lists them all.
  // The other categories still filter by their own type.
  const typeFilter = known && known.type !== 'news' ? `type=${known.type}&` : '';
  const { data, loading, error, reload } = useApi<Paged<MediaPost>>(
    known ? `/api/site/media?${typeFilter}page=${page}&limit=12` : null
  );

  if (!known) return <NotFound />;

  return (
    <>
      <Section tone="mist">
        <Container>
          <MediaHeading title={pageTitle(known.key)} />
          <ViewToggle />
          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data?.items.length ? (
            <EmptyState />
          ) : (
            <>
              <div className={`grid gap-2.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 ${view === 'list' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {data.items.map((post) => (
                  <PostCard key={post._id} post={post} view={view} small />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={setPage} />
            </>
          )}
        </Container>
      </Section>
    </>
  );
}

/* ---------------- press releases ---------------- */

/** Masonry columns for the press release gallery: 2 on phones, 3 from md, 4 from lg */
const MASONRY_QUERIES = ['(min-width: 1024px)', '(min-width: 768px)'];
const masonryColumns = () =>
  typeof window === 'undefined' || !window.matchMedia
    ? 2
    : window.matchMedia(MASONRY_QUERIES[0]).matches
      ? 4
      : window.matchMedia(MASONRY_QUERIES[1]).matches
        ? 3
        : 2;

function useMasonryColumns() {
  const [columns, setColumns] = useState(masonryColumns);
  useEffect(() => {
    if (!window.matchMedia) return;
    const lists = MASONRY_QUERIES.map((q) => window.matchMedia(q));
    const update = () => setColumns(masonryColumns());
    lists.forEach((mq) => mq.addEventListener('change', update));
    return () => lists.forEach((mq) => mq.removeEventListener('change', update));
  }, []);
  return columns;
}

/**
 * The Press Releases page: a masonry gallery of newspaper cuttings, each at its own
 * height with its title (if any) beneath. Items are dealt across the columns in turn, so
 * the newest read left to right along the top. A click opens the cutting full size in
 * the lightbox, where the arrows step through the rest of the page.
 */
export function PressReleaseList() {
  const { lang, pageTitle } = useSite();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const columns = useMasonryColumns();
  const { data, loading, error, reload } = useApi<Paged<PressRelease>>(
    `/api/site/press-releases?page=${page}&limit=24`
  );
  const items = data?.items ?? [];
  const stacks = Array.from({ length: columns }, (_, c) =>
    items.map((item, i) => ({ item, i })).filter(({ i }) => i % columns === c)
  );

  return (
    <Section tone="mist">
      <Container>
        <MediaHeading title={pageTitle('pressReleases')} />
        {loading ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !items.length ? (
          <EmptyState />
        ) : (
          <>
            <div className="flex items-start gap-2.5 sm:gap-5">
              {stacks.map((stack, c) => (
                <div key={c} className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-5">
                  {stack.map(({ item, i }) => {
                    const title = t(item.title, lang);
                    return (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => setOpen(i)}
                        className="card-hover group block w-full overflow-hidden rounded-xl border border-plum-100 bg-white p-1.5 text-start shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-magenta-500 sm:rounded-2xl sm:p-2"
                      >
                        <span className="relative block overflow-hidden rounded-lg bg-mist-deep sm:rounded-xl">
                          <img
                            src={item.image}
                            alt={title}
                            loading="lazy"
                            className="block h-auto min-h-24 w-full transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                          <span className="pointer-events-none absolute end-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-ink/55 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                            <Maximize2 size={14} />
                          </span>
                        </span>
                        {title && (
                          <span className="block px-1 pb-0.5 pt-2 sm:px-2 sm:pb-1 sm:pt-2.5">
                            <span className="line-clamp-3 type-body-sm font-semibold leading-snug text-plum-800 max-sm:type-caption [overflow-wrap:anywhere]">
                              {title}
                            </span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <Pagination page={data!.page} pages={data!.pages} onPage={setPage} />
            {open !== null && (
              <Lightbox
                items={items.map((item) => ({ url: item.image, thumbnailUrl: item.image, caption: item.title, kind: 'image' as const }))}
                index={open}
                onClose={() => setOpen(null)}
                onIndex={setOpen}
              />
            )}
          </>
        )}
      </Container>
    </Section>
  );
}

export function MediaDetail() {
  const { slug, type } = useParams();
  const { lang, path, s, h } = useSite();
  const { view } = useViewMode();
  const { data, loading, error, notFound, reload } = useApi<MediaPost>(
    slug ? `/api/site/media/${slug}` : null
  );

  if (notFound) return <NotFound />;
  if (loading) return <DetailSkeleton />;
  if (error) {
    return (
      <Container className="py-20">
        <ErrorState message={error} onRetry={reload} />
      </Container>
    );
  }
  if (!data) return null;

  const typeKey = POST_TYPES.find((p) => p.type === (type ?? data.type))?.key ?? 'news';

  return (
    <>
      <PageHeader
        title={t(data.title, lang)}
        image={data.coverImage}
        breadcrumb={[
          { label: s('home'), to: path('/') },
          { label: s(typeKey), to: path(`/media/${data.type}`) },
          { label: t(data.title, lang) },
        ]}
      />
      <Section tone="mist">
        <Container className="max-w-4xl">
          {/* One content card: details, summary and story, then downloads and photos */}
          <ContentPanel>
            <PanelSection>
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-plum-100/80 pb-2.5 type-caption text-ink-muted sm:mb-6 sm:gap-x-5 sm:gap-y-2 sm:pb-4">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-magenta-500" />
                  {s('publishedOn')}: {formatDate(data.publishedAt, lang)}
                </span>
                {t(data.author, lang) && (
                  <span>
                    {s('author')}: {t(data.author, lang)}
                  </span>
                )}
                {data.source && (
                  <span>
                    {s('source')}: {data.source}
                  </span>
                )}
              </div>

              {t(data.excerpt, lang) && (
                <p className="user-text mb-4 rounded-e-xl border-s-4 border-magenta-400 bg-magenta-50/50 py-2 pe-3 ps-3.5 type-body-lg font-medium leading-relaxed text-ink/80 sm:mb-7 sm:py-3 sm:pe-4 sm:ps-5">
                  {t(data.excerpt, lang)}
                </p>
              )}

              <RichText html={t(data.body, lang)} />

              {data.sourceUrl && (
                <a
                  href={data.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 type-body-sm font-semibold text-magenta-600 underline underline-offset-4 sm:mt-6"
                >
                  {s('source')}
                  <ExternalLinkIcon size={14} />
                </a>
              )}

              {data.tags?.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5 sm:mt-8 sm:gap-2">
                  {data.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-magenta-50 px-2.5 py-0.5 type-meta font-medium text-magenta-600 sm:px-3 sm:py-1">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </PanelSection>

            {data.downloads?.length > 0 && (
              <PanelSection title={h('downloads')} icon={Download}>
                <DownloadList files={data.downloads} lang={lang} />
              </PanelSection>
            )}

            {validMedia(data.gallery).length > 0 && (
              <PanelSection title={h('gallery')} icon={Images}>
                <GalleryGrid items={data.gallery} />
              </PanelSection>
            )}
          </ContentPanel>
        </Container>
      </Section>

      {data.related && data.related.length > 0 && (
        <Section tone="white">
          <Container>
            <SectionHeading eyebrow={h('mediaCentre')} title={h('relatedPosts')} />
            <div className={`grid gap-2.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 ${view === 'list' ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {data.related.map((post) => (
                <PostCard key={post._id} post={post} view={view} />
              ))}
            </div>
          </Container>
        </Section>
      )}
    </>
  );
}

/* ---------------- videos & podcasts ---------------- */

export function VideosPage({ kind }: { kind: 'video' | 'podcast' }) {
  const { pageTitle } = useSite();
  const [page, setPage] = useState(1);
  const [playing, setPlaying] = useState<VideoItem | null>(null);
  const { view } = useViewMode();
  const { data, loading, error, reload } = useApi<Paged<VideoItem>>(
    `/api/site/videos?kind=${kind}&page=${page}&limit=12`
  );

  const label = kind === 'podcast' ? pageTitle('podcasts') : pageTitle('videos');

  return (
    <>
      <Section tone="mist">
        <Container>
          <MediaHeading title={label} />
          <ViewToggle />
          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data?.items.length ? (
            <EmptyState />
          ) : (
            <>
              <div className={`grid gap-2.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 ${view === 'list' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {data.items.map((item) => (
                  <VideoCard key={item._id} item={item} onPlay={setPlaying} view={view} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={setPage} />
            </>
          )}
        </Container>
      </Section>
      {playing && <VideoPlayerModal item={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}

/* ---------------- photo gallery ---------------- */

export function AlbumsIndex() {
  const { pageTitle } = useSite();
  const [page, setPage] = useState(1);
  const { view } = useViewMode();
  const { data, loading, error, reload } = useApi<Paged<Album>>(
    `/api/site/albums?page=${page}&limit=15`
  );

  return (
    <>
      <Section tone="mist">
        <Container>
          <MediaHeading title={pageTitle('photoGallery')} />
          <ViewToggle />
          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data?.items.length ? (
            <EmptyState />
          ) : (
            <>
              {/* Two album cards a row on phones; list view is one row per album */}
              <div className={`gallery-grid ${view === 'list' ? 'max-sm:[--gallery-cols:1]' : ''}`}>
                {data.items.map((album) => (
                  <AlbumCard key={album._id} album={album} view={view} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={setPage} />
            </>
          )}
        </Container>
      </Section>
    </>
  );
}

export function AlbumDetail() {
  const { slug } = useParams();
  const { lang, path, s, pageTitle } = useSite();
  const { data, loading, error, notFound, reload } = useApi<Album>(
    slug ? `/api/site/albums/${slug}` : null
  );

  if (notFound) return <NotFound />;
  if (loading) return <DetailSkeleton />;
  if (error) {
    return (
      <Container className="py-20">
        <ErrorState message={error} onRetry={reload} />
      </Container>
    );
  }
  if (!data) return null;

  return (
    <>
      <PageHeader
        title={t(data.title, lang)}
        description={t(data.description, lang)}
        image={data.coverImage}
        breadcrumb={[
          { label: s('home'), to: path('/') },
          { label: pageTitle('photoGallery'), to: path('/media/gallery') },
          { label: t(data.title, lang) },
        ]}
      />
      <Section tone="mist">
        <Container>
          {/* One content card holding the album's photos */}
          <ContentPanel>
            <PanelSection title={data.eventDate ? formatDate(data.eventDate, lang) : undefined} icon={CalendarDays}>
              {validMedia(data.items).length ? <GalleryGrid items={data.items} /> : <EmptyState />}
            </PanelSection>
          </ContentPanel>
        </Container>
      </Section>
    </>
  );
}

/* ---------------- downloads ---------------- */

const DOWNLOAD_CATEGORIES = [
  { value: '', key: 'all' },
  { value: 'official-document', key: 'officialDocuments' },
  { value: 'constitution', key: 'constitution' },
  { value: 'poster', key: 'posters' },
];

export function DownloadsPage() {
  const { s, pageTitle } = useSite();
  const [category, setCategory] = useState('');
  const { data, loading, error, reload } = useApi<{ items: DownloadItem[] }>(
    `/api/site/downloads${category ? `?category=${category}` : ''}`
  );

  return (
    <>
      <Section tone="mist">
        <Container>
          <MediaHeading title={pageTitle('downloads')} />

          <div className="mb-4 flex flex-wrap gap-1.5 sm:mb-7 sm:gap-2">
            {DOWNLOAD_CATEGORIES.map((c) => (
              <button
                key={c.value}
                onClick={() => setCategory(c.value)}
                className={`rounded-full px-3 py-1.5 type-caption font-semibold transition sm:px-4 sm:py-2 ${
                  category === c.value
                    ? 'bg-magenta-500 text-white'
                    : 'border border-plum-200 text-ink-muted hover:border-magenta-300'
                }`}
              >
                {s(c.key)}
              </button>
            ))}
          </div>

          {loading ? (
            <ListSkeleton variant="rows" />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data?.items.length ? (
            <EmptyState />
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {data.items.map((item) => (
                <DownloadRow key={item._id} item={item} />
              ))}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
