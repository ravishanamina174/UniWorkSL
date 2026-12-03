import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PlatformFeedback, feedbackWordCount } from './platform-feedback';

jest.mock('lucide-react-native', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return new Proxy({}, { get: () => (props: object) => react.createElement(View, props) });
});

describe('Student profile feedback', () => {
  it('counts words across whitespace', () => {
    expect(feedbackWordCount('  one\n two   three ')).toBe(3);
    expect(feedbackWordCount(' ')).toBe(0);
  });

  it('expands and submits a selected area', async () => {
    const submit = jest.fn(async () => undefined);
    const view = await render(React.createElement(PlatformFeedback, { onSubmit: submit }));
    expect(view.queryByText('What should we improve?')).toBeNull();
    await fireEvent.press(view.getByLabelText('Expand feedback form'));
    await fireEvent.press(view.getByLabelText('Safety & Trust'));
    await fireEvent.press(view.getByLabelText('Send Feedback'));
    await waitFor(() => expect(submit).toHaveBeenCalledWith({ areas: ['SAFETY_TRUST'], thoughts: null }));
    expect(view.getByText('Thank you! Your feedback helps us improve UniWorkSL.')).toBeTruthy();
  });

  it('keeps written feedback after a failed submission', async () => {
    const submit = jest.fn(async () => { throw new Error('Network unavailable'); });
    const view = await render(React.createElement(PlatformFeedback, { onSubmit: submit }));
    await fireEvent.press(view.getByLabelText('Expand feedback form'));
    await fireEvent.changeText(view.getByLabelText('Your Thoughts (optional)'), 'Better search');
    await fireEvent.press(view.getByLabelText('Send Feedback'));
    await waitFor(() => expect(view.getByText('Network unavailable')).toBeTruthy());
    expect(view.getByLabelText('Your Thoughts (optional)').props.value).toBe('Better search');
  });
});
