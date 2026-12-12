import { render, screen, userEvent } from '@testing-library/react-native';
import { strings } from '../i18n';
import { VerifyEmailScreen } from './VerifyEmailScreen';

describe('VerifyEmailScreen', () => {
  test('shows the address and leads to login or back to the form', async () => {
    const user = userEvent.setup();
    const onGoToLogin = jest.fn();
    const onChangeEmail = jest.fn();
    await render(
      <VerifyEmailScreen
        email="ada@example.com"
        onGoToLogin={onGoToLogin}
        onChangeEmail={onChangeEmail}
      />,
    );

    expect(screen.getByText('ada@example.com')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: strings.verifyEmailConfirmed }));
    await user.press(screen.getByRole('button', { name: strings.verifyEmailWrongAddress }));

    expect(onGoToLogin).toHaveBeenCalledTimes(1);
    expect(onChangeEmail).toHaveBeenCalledTimes(1);
  });
});
