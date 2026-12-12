import { render, screen, userEvent } from '@testing-library/react-native';
import { workflow } from '../workflows/fixtures';
import { WorkflowCard } from './WorkflowCard';

describe('WorkflowCard', () => {
  test('shows the name and the state of an enabled workflow', async () => {
    await render(
      <WorkflowCard workflow={workflow()} index={0} saving={false} onToggle={jest.fn()} />,
    );

    expect(screen.getByText('Bug triage')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Bug triage' })).toBeChecked();
  });

  test('shows a disabled workflow with its switch off', async () => {
    await render(
      <WorkflowCard
        workflow={workflow({ enabled: false })}
        index={0}
        saving={false}
        onToggle={jest.fn()}
      />,
    );

    expect(screen.getByRole('switch', { name: 'Bug triage' })).not.toBeChecked();
  });

  test('asks for the new state when the switch is pressed', async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    await render(
      <WorkflowCard workflow={workflow()} index={0} saving={false} onToggle={onToggle} />,
    );

    await user.press(screen.getByRole('switch', { name: 'Bug triage' }));

    expect(onToggle).toHaveBeenCalledWith(false);
  });

  test('disables the switch while saving', async () => {
    await render(<WorkflowCard workflow={workflow()} index={0} saving onToggle={jest.fn()} />);

    expect(screen.getByRole('switch', { name: 'Bug triage' })).toBeDisabled();
  });
});
