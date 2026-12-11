import { render, screen } from '@testing-library/react-native';
import { ErrorMessage } from './ErrorMessage';

describe('ErrorMessage', () => {
  test('renders its text as an alert', async () => {
    await render(<ErrorMessage>Something went wrong</ErrorMessage>);

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  });
});
