import { render, screen, userEvent } from '@testing-library/react-native';
import { Toggle } from './Toggle';

describe('Toggle', () => {
  test('reports its state and asks for the opposite one when pressed', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(<Toggle label="Bug triage" value onChange={onChange} />);

    const toggle = screen.getByRole('switch', { name: 'Bug triage' });
    expect(toggle).toBeChecked();
    await user.press(toggle);

    expect(onChange).toHaveBeenCalledWith(false);
  });

  test('asks to turn on when off', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(<Toggle label="Bug triage" value={false} onChange={onChange} />);

    const toggle = screen.getByRole('switch', { name: 'Bug triage' });
    expect(toggle).not.toBeChecked();
    await user.press(toggle);

    expect(onChange).toHaveBeenCalledWith(true);
  });

  test('ignores presses when disabled', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(<Toggle label="Bug triage" value onChange={onChange} disabled />);

    const toggle = screen.getByRole('switch', { name: 'Bug triage' });
    await user.press(toggle);

    expect(toggle).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
