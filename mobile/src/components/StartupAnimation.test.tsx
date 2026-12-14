import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';
import StartupAnimation, { INTRO_MS, STARTUP_TEST_ID } from './StartupAnimation';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

/** Longer than the curtain, in ms. */
const EXIT = 1000;

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

/** Moves the clock, then lets React apply the state changes and start what they trigger. */
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('StartupAnimation', () => {
  it('tells the layout it is shown, so the native splash can go', async () => {
    const onShown = jest.fn();
    await render(<StartupAnimation ready onShown={onShown} onFinish={jest.fn()} />);

    fireEvent(screen.getByTestId(STARTUP_TEST_ID, { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
    });

    expect(onShown).toHaveBeenCalledTimes(1);
  });

  it('plays the whole intro before the curtain rises, even if the app is ready', async () => {
    const onFinish = jest.fn();
    await render(<StartupAnimation ready onShown={jest.fn()} onFinish={onFinish} />);

    await advance(INTRO_MS - 1);
    expect(onFinish).not.toHaveBeenCalled();

    await advance(1);
    await advance(EXIT);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('waits for the app to be ready', async () => {
    const onFinish = jest.fn();
    const view = await render(<StartupAnimation ready={false} onShown={jest.fn()} onFinish={onFinish} />);

    await advance(INTRO_MS + EXIT);
    expect(onFinish).not.toHaveBeenCalled();

    await view.rerender(<StartupAnimation ready onShown={jest.fn()} onFinish={onFinish} />);
    await advance(EXIT);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('only fades out when the system removes animations', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const onFinish = jest.fn();
    await render(<StartupAnimation ready onShown={jest.fn()} onFinish={onFinish} />);

    await advance(0);
    await advance(300);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('is hidden from screen readers', async () => {
    await render(<StartupAnimation ready onShown={jest.fn()} onFinish={jest.fn()} />);

    const overlay = screen.getByTestId(STARTUP_TEST_ID, { includeHiddenElements: true });
    expect(overlay).toHaveProp('importantForAccessibility', 'no-hide-descendants');
  });
});
