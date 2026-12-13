import { render, screen, userEvent } from '@testing-library/react-native';
import { colors } from '../theme';
import { GoogleLogo } from './GoogleLogo';
import { ProviderButton } from './ProviderButton';

const TITLE = 'Continue with Google';

describe('ProviderButton', () => {
  test('is a button named by its title that calls onPress', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <ProviderButton title={TITLE} logo={<GoogleLogo />} color={colors.yellow} onPress={onPress} />,
    );

    await user.press(screen.getByRole('button', { name: TITLE }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('reports busy and ignores presses while loading', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <ProviderButton title={TITLE} logo={<GoogleLogo />} color={colors.yellow} onPress={onPress} loading />,
    );

    const button = screen.getByRole('button', { name: TITLE });
    await user.press(button);

    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(onPress).not.toHaveBeenCalled();
  });
});
