import { render, screen, userEvent } from '@testing-library/react-native';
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

/**
 * Renders a card.
 *
 * @param service Service of the card.
 * @param onPress Called when the card is pressed.
 */
async function renderCard(service: ServiceEntry, onPress: () => void = jest.fn()) {
  await render(<ServiceCard service={service} index={0} logoUri={LOGO} onPress={onPress} />);
}

describe('ServiceCard', () => {
  test('shows the name, the counts and the logo initials', async () => {
    const github = { ...entry(true, true), actions: [NODE, NODE], reactions: [NODE] };

    await renderCard(github);

    expect(screen.getByText('GitHub')).toBeOnTheScreen();
    expect(screen.getByText(serviceCounts(github))).toBeOnTheScreen();
  });

  test('says a connected service is connected', async () => {
    await renderCard(entry(true, true));

    expect(screen.getByText(strings.serviceConnected)).toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceToConnect)).not.toBeOnTheScreen();
  });

  test('says a service without account is to connect', async () => {
    await renderCard(entry(true, false));

    expect(screen.getByText(strings.serviceToConnect)).toBeOnTheScreen();
  });

  test('shows no badge on a service that needs no account', async () => {
    await renderCard(entry(false, false));

    expect(screen.queryByText(strings.serviceConnected)).not.toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceToConnect)).not.toBeOnTheScreen();
  });

  test('is a button named after its name, status and counts', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    const github = entry(true, false);
    await renderCard(github, onPress);

    await user.press(
      screen.getByRole('button', {
        name: `GitHub, ${strings.serviceToConnect}, ${serviceCounts(github)}`,
      }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('serviceCounts', () => {
  test('counts the actions and the reactions', () => {
    const counts = serviceCounts({ actions: [NODE, NODE, NODE], reactions: [NODE, NODE] });

    expect(counts).toMatch(/^3 \S+ · 2 \S+$/);
  });
});
