import { render, screen, userEvent } from '@testing-library/react-native';
import { ListItem } from './ListItem';

describe('ListItem', () => {
  test('shows title and subtitle and calls onPress when pressed', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<ListItem title="GitHub" subtitle="Connected" onPress={onPress} />);

    expect(screen.getByText('Connected')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /GitHub/ }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('renders without a subtitle', async () => {
    await render(<ListItem title="GitHub" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'GitHub' })).toBeOnTheScreen();
  });
});
