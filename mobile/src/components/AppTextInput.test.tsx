import { render, screen, userEvent } from '@testing-library/react-native';
import { AppTextInput } from './AppTextInput';

describe('AppTextInput', () => {
  test('shows its label and uses it as the accessible name', async () => {
    await render(<AppTextInput label="Server address" value="" onChangeText={jest.fn()} />);

    // The visible label is hidden from screen readers to avoid reading it twice.
    expect(screen.getByText('Server address', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText('Server address')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Server address')).toBeOnTheScreen();
  });

  test('passes typed text to onChangeText', async () => {
    const user = userEvent.setup();
    const onChangeText = jest.fn();
    await render(<AppTextInput label="Server address" onChangeText={onChangeText} />);

    await user.type(screen.getByLabelText('Server address'), 'abc');

    expect(onChangeText).toHaveBeenLastCalledWith('abc');
  });
});
