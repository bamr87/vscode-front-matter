// The studio's routes: each area's path, the editor and the run timeline
// under them, the guides, and what to use for each area a later milestone builds.
// The workspaces themselves are @zer0/ui's; this file only places them, and
// turns the destinations they ask for (Destination) into paths.
import { Alert, Anchor, Button, Group, Stack, Title } from '@mantine/core';
import type { ApiClient, PageStatus } from '@zer0/api';
import {
  AccountWorkspace,
  AieoWorkspace,
  AreaIntro,
  BookShelf,
  ContentSwitches,
  BookView,
  ChapterWriter,
  ClaimCheckView,
  Distribution,
  HelpProvider,
  HelpWorkspace,
  IdeasWorkspace,
  isGuide,
  JobLog,
  Newsroom,
  OutboxDesk,
  Overview,
  PageEditor,
  PageList,
  Reputation,
  ResearchWorkspace,
  shortId,
  SitesWorkspace,
  SiteView,
  SourceView,
  STATUS_OPTIONS,
  StudioProvider,
  SuggestionInbox,
  TrialView,
  type AccountSection,
  type AieoSection,
  type AuthHost,
  type Destination,
  type GuideId,
  type OpenStream,
  type OutboxTab,
} from '@zer0/ui';
import { useCallback, useRef, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';

import { AiArea } from './ai/AiArea';
import { CreateArea } from './ai/CreateArea';
import { AREAS, type Area } from './areas';
import { browserAuth, SignedIn } from './auth';
import { Shell } from './Shell';
import { SiteProvider, useSite } from './site';

export function pathFor(to: Destination): string {
  switch (to.to) {
    case 'page':
      return to.tab ? `/write/${to.id}?tab=${to.tab}` : `/write/${to.id}`;
    case 'pages':
      return to.status ? `/write?status=${to.status}` : '/write';
    case 'create':
      return '/create';
    case 'run':
      return `/ai/runs/${to.id}`;
    case 'review':
      return to.runId ? `/review?run=${to.runId}` : '/review';
    case 'ai':
      return to.section && to.section !== 'runs' ? `/ai/${to.section}` : '/ai';
    case 'assistant':
      return `/ai/assistants/${to.id ?? 'new'}`;
    case 'pipeline':
      return `/ai/pipelines/${to.id ?? 'new'}`;
    case 'schema':
      return `/ai/schemas/${to.id ?? 'new'}`;
    case 'conversation':
      return `/ai/conversations/${to.id}`;
    case 'brief':
      return `/create/briefs/${to.id ?? 'new'}`;
    case 'briefs':
      return '/create/briefs';
    case 'ideas':
      return '/ideas';
    case 'research':
      return '/research';
    case 'source':
      return `/research/sources/${to.id}`;
    case 'newsroom':
      return '/newsroom';
    case 'story':
      return `/newsroom/stories/${to.id}`;
    case 'books':
      return '/books';
    case 'book':
      return `/books/${to.id}`;
    case 'chapter':
      return `/books/${to.book}/chapters/${to.id}`;
    case 'outbox':
      return to.tab && to.tab !== 'belt' ? `/outbox/${to.tab}` : '/outbox';
    case 'trial':
      return `/outbox/trials/${to.id}`;
    case 'claim-check':
      return `/outbox/claims/${to.id}`;
    case 'sites':
      return '/sites';
    case 'site':
      return `/sites/${to.id}`;
    case 'job':
      return `/sites/jobs/${to.id}`;
    case 'distribution':
      return to.tab && to.tab !== 'queue' ? `/distribution?tab=${to.tab}` : '/distribution';
    case 'distribution-post':
      return `/distribution/posts/${to.id}`;
    case 'channel':
      return `/distribution/channels/${to.id}`;
    case 'reputation':
      return to.tab && to.tab !== 'reviews' ? `/reputation?tab=${to.tab}` : '/reputation';
    case 'reputation-review':
      return `/reputation/reviews/${to.id}`;
    case 'reputation-profile':
      return `/reputation/profiles/${to.id}`;
    case 'automation':
      return `/ai/automations/${to.id ?? 'new'}`;
    case 'aieo':
      return to.section && to.section !== 'audit' ? `/sites/aieo/${to.section}` : '/sites/aieo';
    case 'switches':
      return '/sites/switches';
    case 'account':
      return to.section && to.section !== 'security' ? `/account/${to.section}` : '/account';
    case 'help':
      return to.guide ? `/help/${to.guide}` : '/help';
  }
}

/** Asked before the studio navigates away from an editor holding unsaved edits. */
export const LEAVE_UNSAVED = 'You have unsaved edits on this page. Leave and discard them?';

export function App({
  api,
  stream,
  auth = browserAuth,
  leave,
}: {
  api: ApiClient;
  stream: OpenStream;
  auth?: AuthHost;
  leave?: (url: string) => void;
}) {
  const navigate = useNavigate();
  // An editor reports unsaved edits here (Host.setDirty); every in-app move asks first while they exist.
  const dirty = useRef(false);
  const setDirty = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);
  const mayLeave = useCallback(() => !dirty.current || window.confirm(LEAVE_UNSAVED), []);
  const go = useCallback(
    (to: Destination) => {
      if (mayLeave()) void navigate(pathFor(to));
    },
    [navigate, mayLeave]
  );
  return (
    <StudioProvider api={api} stream={stream} go={go} auth={auth} setDirty={setDirty}>
      <SignedIn leave={leave}>
        {(person) => (
          <SiteProvider>
            <HelpProvider>
              <Routes>
                <Route element={<Shell person={person} mayLeave={mayLeave} />}>
                  <Route index element={<Home />} />
                  <Route path="write" element={<Write />} />
                  <Route path="write/:id" element={<EditPage />} />
                  <Route path="create/*" element={<CreateArea />} />
                  <Route path="review" element={<Review />} />
                  <Route path="ai/*" element={<AiArea />} />
                  <Route path="ideas" element={<Ideas />} />
                  <Route path="research" element={<Research />} />
                  <Route path="research/sources/:id" element={<SourcePage />} />
                  <Route path="newsroom" element={<NewsroomArea />} />
                  <Route path="newsroom/stories/:id" element={<NewsroomArea />} />
                  <Route path="books" element={<Books />} />
                  <Route path="books/:id" element={<BookPage />} />
                  <Route path="books/:book/chapters/:id" element={<ChapterPage />} />
                  <Route path="outbox" element={<Outbox />} />
                  <Route path="outbox/:tab" element={<Outbox />} />
                  <Route path="outbox/trials/:id" element={<TrialPage />} />
                  <Route path="outbox/claims/:id" element={<ClaimCheckPage />} />
                  <Route path="sites" element={<Sites />} />
                  <Route path="sites/jobs/:id" element={<JobPage />} />
                  <Route path="sites/:id" element={<SitePage />} />
                  <Route path="distribution" element={<DistributionArea />} />
                  <Route path="distribution/posts/:post" element={<DistributionArea />} />
                  <Route path="distribution/channels/:channel" element={<DistributionArea />} />
                  <Route path="reputation" element={<ReputationArea />} />
                  <Route path="reputation/reviews/:review" element={<ReputationArea />} />
                  <Route path="reputation/profiles/:profile" element={<ReputationArea />} />
                  <Route path="sites/aieo/:section?" element={<Aieo />} />
                  <Route path="sites/switches" element={<Switches />} />
                  <Route path="account/provider/callback" element={<ProviderReturn />} />
                  <Route path="account/:section?" element={<Account />} />
                  <Route path="help/:guide?" element={<Help />} />
                  {AREAS.filter((area) => area.soon).map((area) => (
                    <Route
                      key={area.path}
                      path={area.path.slice(1)}
                      element={<Planned area={area} />}
                    />
                  ))}
                  <Route
                    path="*"
                    element={<Section title="Not found">There is nothing at this address.</Section>}
                  />
                </Route>
              </Routes>
            </HelpProvider>
          </SiteProvider>
        )}
      </SignedIn>
    </StudioProvider>
  );
}

const ACCOUNT_SECTIONS: readonly AccountSection[] = ['security', 'sessions', 'tokens'];

function Account() {
  const { section } = useParams();
  const navigate = useNavigate();
  const known = ACCOUNT_SECTIONS.find((s) => s === section);
  if (section && !known)
    return <Section title="Not found">There is nothing at this address.</Section>;
  return (
    <Section title="Your account" guide="account">
      <AccountWorkspace
        section={known ?? 'security'}
        onSection={(next) => void navigate(pathFor({ to: 'account', section: next }))}
      />
    </Section>
  );
}

/** Back from an IdP or GitHub while signed in: a provider just connected, or what went wrong. */
function ProviderReturn() {
  const [params] = useSearchParams();
  const error = params.get('error');
  if (!error) return <Navigate to="/account" replace />;
  return (
    <Section title="Your account">
      <Alert color="red">Connecting the provider did not finish ({error}).</Alert>
      <Anchor component={Link} to="/account">
        Back to your account
      </Anchor>
    </Section>
  );
}

/** An area: its title, what it is for (its guide's summary, with the way to the guide), and its workspace. */
export function Section({
  title,
  guide,
  action,
  children,
}: {
  title: string;
  guide?: GuideId;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Stack>
      <Group justify="space-between">
        <Stack gap={2}>
          <Title order={2}>{title}</Title>
          {guide ? <AreaIntro guide={guide} /> : null}
        </Stack>
        {action}
      </Group>
      {children}
    </Stack>
  );
}

function Home() {
  const { siteId } = useSite();
  return (
    <Section title="Home" guide="getting-started">
      <Overview siteId={siteId} />
    </Section>
  );
}

function Write() {
  const { siteId } = useSite();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const status = STATUS_OPTIONS.find((option) => option.value === params.get('status'))?.value as
    PageStatus | undefined;
  return (
    <Section
      title="Write"
      guide="write"
      action={<Button onClick={() => void navigate('/create')}>New page</Button>}
    >
      <PageList key={status} siteId={siteId} status={status} />
    </Section>
  );
}

function EditPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  return (
    <PageEditor
      key={id}
      pageId={Number(id)}
      tab={params.get('tab') === 'suggestions' ? 'suggestions' : undefined}
    />
  );
}

function Review() {
  const { siteId } = useSite();
  const [params] = useSearchParams();
  const runId = params.get('run') || undefined;
  return (
    <Section title={runId ? `Review run ${shortId(runId)}` : 'Review'} guide="review">
      <SuggestionInbox siteId={runId ? undefined : siteId} runId={runId} />
    </Section>
  );
}

function Ideas() {
  const { siteId } = useSite();
  return (
    <Section title="Ideas" guide="ideas">
      <IdeasWorkspace siteId={siteId} />
    </Section>
  );
}

/** Opens the studio's Research area on the page a person is reading, to capture it there. */
export const bookmarkletFor = (origin: string) =>
  `javascript:void(open('${origin}/studio/research?url='+encodeURIComponent(location.href)))`;

function Research() {
  const { siteId } = useSite();
  const [params] = useSearchParams();
  return (
    <Section title="Research" guide="research">
      <ResearchWorkspace
        siteId={siteId}
        captureUrl={params.get('url') ?? undefined}
        bookmarklet={bookmarkletFor(window.location.origin)}
      />
    </Section>
  );
}

function SourcePage() {
  const { id = '' } = useParams();
  return <SourceView key={id} sourceId={id} />;
}

function NewsroomArea() {
  const { siteId } = useSite();
  const { id } = useParams();
  return (
    <Section title="Newsroom" guide="newsroom">
      <Newsroom siteId={siteId} storyId={id} />
    </Section>
  );
}

function Books() {
  return (
    <Section title="Books" guide="books">
      <BookShelf />
    </Section>
  );
}

function BookPage() {
  const { id } = useParams();
  return <BookView key={id} bookId={Number(id)} />;
}

function ChapterPage() {
  const { book, id } = useParams();
  return <ChapterWriter key={id} bookId={Number(book)} chapterId={Number(id)} />;
}

const OUTBOX_TABS: readonly string[] = ['belt', 'trials', 'claims'];

function Outbox() {
  const { tab } = useParams();
  return (
    <Section title="Outbox" guide="outbox">
      <OutboxDesk tab={tab && OUTBOX_TABS.includes(tab) ? (tab as OutboxTab) : 'belt'} />
    </Section>
  );
}

function TrialPage() {
  const { id = '' } = useParams();
  return <TrialView key={id} trialId={id} />;
}

function ClaimCheckPage() {
  const { id = '' } = useParams();
  return <ClaimCheckView key={id} checkId={id} />;
}

function Sites() {
  return (
    <Section title="Sites" guide="sites">
      <SitesWorkspace />
    </Section>
  );
}

function SitePage() {
  const { id } = useParams();
  return <SiteView key={id} siteId={Number(id)} />;
}

function JobPage() {
  const { id = '' } = useParams();
  return <JobLog key={id} jobId={id} />;
}

const DISTRIBUTION_TABS = ['queue', 'channels', 'ledger', 'statistics'] as const;

function DistributionArea() {
  const { siteId } = useSite();
  const { post, channel } = useParams();
  const [params] = useSearchParams();
  const tab = DISTRIBUTION_TABS.find((t) => t === params.get('tab'));
  return (
    <Section title="Distribution" guide="distribution">
      <Distribution
        siteId={siteId}
        tab={tab}
        postId={post}
        channelId={channel}
        connecting={params.get('connecting') === '1'}
      />
    </Section>
  );
}

const REPUTATION_TABS = ['reviews', 'insights', 'profiles'] as const;

function ReputationArea() {
  const { siteId } = useSite();
  const { review, profile } = useParams();
  const [params] = useSearchParams();
  const tab = REPUTATION_TABS.find((t) => t === params.get('tab'));
  return (
    <Section title="Reputation" guide="reputation">
      <Reputation
        siteId={siteId}
        tab={tab}
        reviewId={review}
        profileId={profile}
        connecting={params.get('connecting') === '1'}
      />
    </Section>
  );
}

function Aieo() {
  const { siteId } = useSite();
  const { section } = useParams();
  return (
    <Section title="AIEO" guide="aieo">
      <AieoWorkspace siteId={siteId} section={(section as AieoSection | undefined) ?? 'audit'} />
    </Section>
  );
}

function Switches() {
  return (
    <Section title="Content switches" guide="switches">
      <ContentSwitches />
    </Section>
  );
}

function Help() {
  const { guide } = useParams();
  const known = isGuide(guide) ? guide : undefined;
  if (guide && !known)
    return <Section title="Not found">There is no guide at this address.</Section>;
  return (
    <Section title="Help">
      <HelpWorkspace at={{ to: 'help', guide: known }} />
    </Section>
  );
}

function Planned({ area }: { area: Area }) {
  if (!area.soon) return null;
  return (
    <Section title={area.label}>
      <Alert color="gray" title="Not in the studio yet">
        <Stack gap="xs" align="flex-start">
          {area.soon.text}
          <Button component="a" href={area.soon.href} variant="light" size="xs">
            {area.soon.label}
          </Button>
        </Stack>
      </Alert>
    </Section>
  );
}
