import { render, screen, userEvent } from '@testing-library/react-native';
import { TabButton } from './TabButton';
import { SettingsIcon, WorkflowsIcon } from './TabIcons';

describe('TabButton', () => {
  test('is a tab named by its label, selected when focused', async () => {
    await render(<TabButton label="Settings" icon={SettingsIcon} isFocused />);

    expect(screen.getByRole('tab', { name: 'Settings' })).toBeSelected();
  });

  test('is not selected when another tab is focused', async () => {
    await render(<TabButton label="Workflows" icon={WorkflowsIcon} />);

    expect(screen.getByRole('tab', { name: 'Workflows' })).not.toBeSelected();
  });

  test('calls onPress when pressed', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<TabButton label="Workflows" icon={WorkflowsIcon} onPress={onPress} />);

    await user.press(screen.getByRole('tab', { name: 'Workflows' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
