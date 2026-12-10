import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';
import { SERVER_ADDRESS_KEY } from '../config/serverAddress';
import { strings } from '../strings';
import { ServerAddressScreen } from './ServerAddressScreen';

describe('ServerAddressScreen', () => {
  beforeEach(() => AsyncStorage.clear());

  test('shows an error and saves nothing for an invalid address', async () => {
    const user = userEvent.setup();
    const onSaved = jest.fn();
    await render(<ServerAddressScreen onSaved={onSaved} />);

    await user.type(screen.getByLabelText(strings.serverAddressLabel), 'area.example.com');
    await user.press(screen.getByRole('button', { name: strings.save }));

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.serverAddressInvalid);
    expect(onSaved).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(SERVER_ADDRESS_KEY)).toBeNull();
  });

  test('saves a valid address and reports it', async () => {
    const user = userEvent.setup();
    const onSaved = jest.fn();
    await render(<ServerAddressScreen onSaved={onSaved} />);

    await user.type(screen.getByLabelText(strings.serverAddressLabel), 'https://area.example.com/');
    await user.press(screen.getByRole('button', { name: strings.save }));

    expect(onSaved).toHaveBeenCalledWith('https://area.example.com');
    expect(await AsyncStorage.getItem(SERVER_ADDRESS_KEY)).toBe('https://area.example.com');
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  test('shows an error when the address cannot be saved', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    const user = userEvent.setup();
    const onSaved = jest.fn();
    await render(<ServerAddressScreen onSaved={onSaved} />);

    await user.type(screen.getByLabelText(strings.serverAddressLabel), 'https://area.example.com');
    await user.press(screen.getByRole('button', { name: strings.save }));

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.serverAddressSaveFailed);
    expect(onSaved).not.toHaveBeenCalled();
  });
});
