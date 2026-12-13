import { fireEvent, render, screen } from '@testing-library/react-native';
import { initials, LOGO_TEST_ID, ServiceLogo } from './ServiceLogo';

describe('initials', () => {
  test.each([
    ['GitHub', 'GH'],
    ['Gmail', 'GM'],
    ['timer', 'TI'],
    ['X', 'X'],
  ])('%s gives %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('ServiceLogo', () => {
  test('shows the logo image', async () => {
    await render(<ServiceLogo name="GitHub" uri="https://area.example.com/github.png" />);

    expect(screen.getByTestId(LOGO_TEST_ID, { includeHiddenElements: true }).props.source).toEqual({
      uri: 'https://area.example.com/github.png',
      headers: undefined,
    });
  });

  test('shows the initials when the image cannot be loaded', async () => {
    await render(<ServiceLogo name="GitHub" uri="https://area.example.com/github.png" />);

    await fireEvent(screen.getByTestId(LOGO_TEST_ID, { includeHiddenElements: true }), 'error');

    expect(screen.getByText('GH', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  test('shows the initials when there is no logo', async () => {
    await render(<ServiceLogo name="Gmail" uri={null} />);

    expect(screen.getByText('GM', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
