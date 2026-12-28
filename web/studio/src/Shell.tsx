// The studio's frame: the navigation over every area, the site switcher, help
// on the area that is open, the light/dark switch and the person's menu
// (their account, API tokens, sign-out), around whichever area is open. Its links ask `mayLeave` first,
// so an editor's unsaved edits are only dropped on the person's word.
import {
  ActionIcon,
  AppShell,
  Badge,
  Burger,
  Button,
  Group,
  Menu,
  NavLink,
  ScrollArea,
  Text,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconMoon, IconSun } from '@tabler/icons-react';
import { SitePicker, useHelp } from '@zer0/ui';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';

import { areaAt, AREAS, GROUPS, type Area } from './areas';
import { useSignOut, type Person } from './auth';
import { useSite } from './site';

export function Shell({
  person,
  mayLeave = () => true,
}: {
  person: Person;
  mayLeave?: () => boolean;
}) {
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const help = useHelp();
  const here = areaAt(pathname);
  const guide = pathname.startsWith('/account') ? 'account' : here?.guide;
  const link = (area: Area) => (
    <NavLink
      key={area.path}
      component={Link}
      to={area.path}
      onClick={(event) => {
        if (!mayLeave()) event.preventDefault();
        else close();
      }}
      label={area.label}
      leftSection={<area.icon size={18} stroke={1.6} />}
      rightSection={
        area.soon ? (
          <Badge size="xs" variant="light" color="gray">
            Soon
          </Badge>
        ) : null
      }
      active={area === here}
      aria-current={area === here ? 'page' : undefined}
      py={4}
    />
  );
  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 230, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <a href="#main" className="zer0-skip">
        Skip to the content
      </a>
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Navigation"
            />
            <Text fw={700} visibleFrom="sm">
              zer0 studio
            </Text>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <SiteSwitcher />
            {pathname.startsWith('/help') ? null : (
              <Button variant="default" px="sm" miw="max-content" onClick={() => help({ guide })}>
                Help
              </Button>
            )}
            <SchemeToggle />
            <PersonMenu person={person} mayLeave={mayLeave} />
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs" aria-label="Areas">
        <AppShell.Section grow component={ScrollArea} type="auto" scrollbarSize={6}>
          {AREAS.filter((area) => !area.group).map(link)}
          {GROUPS.map((group) => (
            <div key={group} role="group" aria-label={group}>
              <Text size="xs" c="dimmed" fw={600} px="sm" pt="xs" pb={2}>
                {group}
              </Text>
              {AREAS.filter((area) => area.group === group).map(link)}
            </div>
          ))}
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main id="main" tabIndex={-1}>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

function SiteSwitcher() {
  const { siteId, setSiteId } = useSite();
  return <SitePicker value={siteId} onChange={setSiteId} />;
}

function useScheme() {
  const { setColorScheme } = useMantineColorScheme();
  const dark = useComputedColorScheme('light') === 'dark';
  return {
    dark,
    label: dark ? 'Use the light theme' : 'Use the dark theme',
    flip: () => setColorScheme(dark ? 'light' : 'dark'),
  };
}

/** The light/dark switch; a phone's header has no room for it, so there it is in the person's menu. */
function SchemeToggle() {
  const { dark, label, flip } = useScheme();
  return (
    <ActionIcon variant="default" size="lg" visibleFrom="sm" aria-label={label} onClick={flip}>
      {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
    </ActionIcon>
  );
}

function PersonMenu({ person, mayLeave }: { person: Person; mayLeave: () => boolean }) {
  const signOut = useSignOut();
  const scheme = useScheme();
  const go = useNavigate();
  const navigate = (to: string) => (mayLeave() ? go(to) : undefined);
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={`${person.name || person.username}, signed in as ${person.username}`}
          w="auto"
          px="xs"
        >
          <Text size="sm" truncate maw={{ base: 90, sm: 200 }}>
            {person.name || person.username}
          </Text>
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{person.email || person.username}</Menu.Label>
        <Menu.Item onClick={() => void navigate('/account')}>Account and security</Menu.Item>
        <Menu.Item onClick={() => void navigate('/account/tokens')}>API tokens</Menu.Item>
        <Menu.Item hiddenFrom="sm" onClick={scheme.flip}>
          {scheme.label}
        </Menu.Item>
        <Menu.Item onClick={() => mayLeave() && signOut.mutate()}>Sign out</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
