// The studio's areas (docs/plan/TARGET.md § The studio), in navigation order:
// the order content moves in — planned, made, published — then what runs the
// sites and the automation. What each is for is its guide's own summary
// (web/packages/ui/guides), so the navigation, the area and Help never
// disagree. An area that is not built yet says so and what to use until it is
// (docs/plan/PLAN.md § 3), so nobody mistakes it for a broken one.
import {
  IconArrowsExchange,
  IconBook,
  IconBulb,
  IconChecklist,
  IconFilePlus,
  IconHome,
  IconNews,
  IconPencil,
  IconPhoto,
  IconSearch,
  IconSend,
  IconSettings,
  IconSparkles,
  IconStar,
  IconTarget,
  IconToggleRight,
  IconWorld,
  type Icon,
} from '@tabler/icons-react';
import type { GuideId } from '@zer0/ui';

export type Group = 'Plan' | 'Make' | 'Publish' | 'Run';
export const GROUPS: readonly Group[] = ['Plan', 'Make', 'Publish', 'Run'];

export interface Area {
  path: string;
  label: string;
  icon: Icon;
  /** The part of the work it belongs to; Home stands alone. */
  group?: Group;
  guide?: GuideId;
  /** For an area that is not built yet: what it will hold, and where that is done until then. */
  soon?: { text: string; href: string; label: string };
}

export const AREAS: Area[] = [
  { path: '/', label: 'Home', guide: 'getting-started', icon: IconHome },
  { path: '/ideas', label: 'Ideas', group: 'Plan', guide: 'ideas', icon: IconBulb },
  { path: '/research', label: 'Research', group: 'Plan', guide: 'research', icon: IconSearch },
  { path: '/newsroom', label: 'Newsroom', group: 'Plan', guide: 'newsroom', icon: IconNews },
  { path: '/create', label: 'Create', group: 'Make', guide: 'create', icon: IconFilePlus },
  { path: '/write', label: 'Write', group: 'Make', guide: 'write', icon: IconPencil },
  { path: '/books', label: 'Books', group: 'Make', guide: 'books', icon: IconBook },
  {
    path: '/media',
    label: 'Media',
    group: 'Make',
    icon: IconPhoto,
    soon: {
      text: 'Your images and documents will be managed here. Until then, upload and organise images in the platform admin.',
      href: '/admin/images/',
      label: 'Open images',
    },
  },
  { path: '/review', label: 'Review', group: 'Publish', guide: 'review', icon: IconChecklist },
  {
    path: '/distribution',
    label: 'Distribution',
    group: 'Publish',
    guide: 'distribution',
    icon: IconSend,
  },
  {
    path: '/reputation',
    label: 'Reputation',
    group: 'Publish',
    guide: 'reputation',
    icon: IconStar,
  },
  { path: '/sites', label: 'Sites', group: 'Run', guide: 'sites', icon: IconWorld },
  { path: '/sites/aieo', label: 'AIEO', group: 'Run', guide: 'aieo', icon: IconTarget },
  {
    path: '/sites/switches',
    label: 'Content switches',
    group: 'Run',
    guide: 'switches',
    icon: IconToggleRight,
  },
  { path: '/ai', label: 'AI', group: 'Run', guide: 'ai', icon: IconSparkles },
  { path: '/outbox', label: 'Outbox', group: 'Run', guide: 'outbox', icon: IconArrowsExchange },
  {
    path: '/admin',
    label: 'Admin',
    group: 'Run',
    icon: IconSettings,
    soon: {
      text: 'People, groups and their permissions will be managed here. Until then, an administrator manages them on the platform’s own pages.',
      href: '/django-admin/auth/',
      label: 'Open people and groups',
    },
  },
];

/** The area a path is in: the most specific one, so /sites/aieo is AIEO and not Sites. */
export function areaAt(pathname: string): Area | undefined {
  const inside = AREAS.filter(
    (area) => pathname === area.path || pathname.startsWith(`${area.path}/`)
  );
  return inside.sort((a, b) => b.path.length - a.path.length)[0];
}
