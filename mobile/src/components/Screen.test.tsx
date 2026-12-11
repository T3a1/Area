import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { Screen } from './Screen';

describe('Screen', () => {
  test('renders its children', async () => {
    await render(
      <Screen>
        <Text>Content</Text>
      </Screen>,
    );

    expect(screen.getByText('Content')).toBeOnTheScreen();
  });
});
