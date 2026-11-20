// A site's design in a line, on the site's page: its skin and how many tokens
// it overrides, read from the site's settings, with the way into the Design
// workspace for that site — where the design is edited, previewed and checked
// (the settings form once edited the two fields as free text).
import { Button, Group, Stack, Text } from '@mantine/core';

import { useGo } from '../context';
import { fromSettings, strangerSkin, summary, type StoredDesign } from './state';

export function DesignSummary({ siteId, stored }: { siteId: number; stored: StoredDesign }) {
  const go = useGo();
  const stranger = strangerSkin(stored);
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        Design
      </Text>
      <Text size="sm">{summary(fromSettings(stored))}</Text>
      {stranger ? (
        <Text size="xs" c="dimmed">
          The stored skin “{stranger}” is not one of the design system’s; the Design workspace replaces it when it saves.
        </Text>
      ) : null}
      <Text size="xs" c="dimmed">
        The skin, the token overrides, a live preview and the contrast report are in the Design workspace.
      </Text>
      <Group>
        <Button variant="light" size="xs" onClick={() => go({ to: 'design', site: siteId })}>
          Open in Design
        </Button>
      </Group>
    </Stack>
  );
}
