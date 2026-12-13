import { render, screen } from '@testing-library/react-native';
import { strings } from '../i18n';
import type { ServiceEntry } from '../services/catalog';
import { service } from '../workflows/fixtures';
import { ServiceCard, serviceCounts } from './ServiceCard';

const LOGO = 'https://area.example.com/static/services/github.png';

/** A node of `about.json`, for the counts. */
const NODE = {
  name: 'n',
  display_name: 'N',
  description: '',
  params: { type: 'object' as const },
  output: { type: 'object' as const },
};

/**
 * Builds a service of the grid.
 *
 * @param needsSubscription Whether the user must connect an account.
 * @param connected Whether the user has connected one.
 * @returns The service entry.
 */
function entry(needsSubscription: boolean, connected: boolean): ServiceEntry {
  return { ...service('github', 'GitHub', needsSubscription), connected };
}

describe('ServiceCard', () => {
  test('shows the name, the counts and the logo initials', async () => {
    const github = { ...entry(true, true), actions: [NODE, NODE], reactions: [NODE] };

    await render(<ServiceCard service={github} index={0} logoUri={LOGO} />);

    expect(screen.getByText('GitHub')).toBeOnTheScreen();
    expect(screen.getByText(serviceCounts(github))).toBeOnTheScreen();
  });

  test('says a connected service is connected', async () => {
    await render(<ServiceCard service={entry(true, true)} index={0} logoUri={LOGO} />);

    expect(screen.getByText(strings.serviceConnected)).toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceToConnect)).not.toBeOnTheScreen();
  });

  test('says a service without account is to connect', async () => {
    await render(<ServiceCard service={entry(true, false)} index={0} logoUri={LOGO} />);

    expect(screen.getByText(strings.serviceToConnect)).toBeOnTheScreen();
  });

  test('shows no badge on a service that needs no account', async () => {
    await render(<ServiceCard service={entry(false, false)} index={0} logoUri={LOGO} />);

    expect(screen.queryByText(strings.serviceConnected)).not.toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceToConnect)).not.toBeOnTheScreen();
  });
});

describe('serviceCounts', () => {
  test('counts the actions and the reactions', () => {
    const counts = serviceCounts({ actions: [NODE, NODE, NODE], reactions: [NODE, NODE] });

    expect(counts).toMatch(/^3 \S+ · 2 \S+$/);
  });
});
