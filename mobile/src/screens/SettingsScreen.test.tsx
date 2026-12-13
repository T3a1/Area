import { render, screen, userEvent } from '@testing-library/react-native';
import { strings } from '../i18n';
import { SettingsScreen } from './SettingsScreen';

const ADDRESS = 'https://area.example.com';

/**
 * Renders the screen.
 *
 * @param signingOut `true` while the sign-out request runs.
 * @returns The sign-out mock.
 */
async function renderScreen(signingOut = false) {
  const onSignOut = jest.fn();
  await render(
    <SettingsScreen
      serverAddress={ADDRESS}
      version="1.2.3"
      signingOut={signingOut}
      onSignOut={onSignOut}
    />,
  );
  return { onSignOut };
}

describe('SettingsScreen', () => {
  test('shows the server address and the app version', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: strings.settingsTitle })).toBeOnTheScreen();
    expect(screen.getByText(strings.serverAddressTitle)).toBeOnTheScreen();
    expect(screen.getByText(ADDRESS)).toBeOnTheScreen();
    expect(screen.getByText(`${strings.appVersion} 1.2.3`)).toBeOnTheScreen();
  });

  test('signs out from the button', async () => {
    const user = userEvent.setup();
    const { onSignOut } = await renderScreen();

    await user.press(screen.getByRole('button', { name: strings.signOut }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  test('ignores presses while signing out', async () => {
    const user = userEvent.setup();
    const { onSignOut } = await renderScreen(true);

    const button = screen.getByRole('button', { name: strings.signOut });
    await user.press(button);

    expect(button).toBeBusy();
    expect(onSignOut).not.toHaveBeenCalled();
  });
});
