import { render, screen, userEvent } from '@testing-library/react-native';
import { AppButton } from './AppButton';

describe('AppButton', () => {
  test('calls onPress when pressed', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<AppButton title="Save" onPress={onPress} />);

    await user.press(screen.getByRole('button', { name: 'Save' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('ignores presses when disabled', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<AppButton title="Save" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Save' });
    await user.press(button);

    expect(button).toBeDisabled();
    expect(onPress).not.toHaveBeenCalled();
  });

  test('keeps its name, reports busy and ignores presses while loading', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<AppButton title="Save" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Save' });
    await user.press(button);

    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(onPress).not.toHaveBeenCalled();
  });

  test('outline variant works like the primary one', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<AppButton title="Sign out" onPress={onPress} variant="outline" />);

    await user.press(screen.getByRole('button', { name: 'Sign out' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
