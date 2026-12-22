import React from 'react';
import { render, screen } from '@testing-library/react';
import LoginPage from '@/app/login/page';

let mockSearch = '';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockSearch = '';
  sessionStorage.clear();
});

describe('LoginPage', () => {
  it('shows the scheduled deletion date in written-out local time', async () => {
    const eraseAt = Math.floor(new Date(2027, 0, 19, 12).getTime() / 1000);
    mockSearch = `deleted=${eraseAt}`;

    render(<LoginPage />);

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Your account will be deleted on 19 January 2027. Sign in before then to keep it.',
    );
    expect(screen.getByRole('button', { name: 'Login' })).toBeEnabled();
  });

  it.each(['invalid', '-1', '0', '99999999999999999'])(
    'ignores an invalid deletion timestamp of %s',
    (value) => {
      mockSearch = `deleted=${value}`;
      render(<LoginPage />);

      expect(screen.queryByText(/Your account will be deleted/)).toBeNull();
      expect(screen.queryByText(/Invalid Date/)).toBeNull();
    },
  );

  it('renders AuthForm with mode="login"', () => {
    render(<LoginPage />);
    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Username')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
  });
});
