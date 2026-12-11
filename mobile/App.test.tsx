import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';
import App from './App';
import { SERVER_ADDRESS_KEY } from './src/config/serverAddress';
import { strings } from './src/strings';

describe('App', () => {
  beforeEach(() => AsyncStorage.clear());

  test('asks for the server address on first start', async () => {
    await render(<App />);
    expect(await screen.findByLabelText(strings.serverAddressLabel)).toBeOnTheScreen();
  });

  test('keeps the saved address across restarts and lets the user change it', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, 'https://area.example.com');
    const user = userEvent.setup();
    await render(<App />);

    expect(await screen.findByText('https://area.example.com')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: strings.change }));
    expect(screen.getByLabelText(strings.serverAddressLabel)).toHaveDisplayValue(
      'https://area.example.com',
    );
  });
});
