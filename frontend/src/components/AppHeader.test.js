import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import axios from 'axios';
import AppHeader, { formatAvatarName, formatStaffName } from './AppHeader';
import { MobileNavProvider } from './MobileNavContext';

jest.mock('axios');

describe('AppHeader & Formatting Helpers', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('token', 'tok-123');
    localStorage.setItem('session_id', 'sess-456');
    localStorage.setItem('username', 'kishore_singh');
    delete window.location;
    window.location = { href: '' };
  });

  afterAll(() => {
    window.location = originalLocation;
  });

  it('strips honorific prefixes and underscores in formatAvatarName', () => {
    expect(formatAvatarName('Dr. Kishore Singh')).toBe('Kishore Singh');
    expect(formatAvatarName('dr kishore singh')).toBe('kishore singh');
    expect(formatAvatarName('Prof. Ananya Rao')).toBe('Ananya Rao');
    expect(formatAvatarName('lab_staff1')).toBe('lab staff1');
    expect(formatAvatarName('')).toBe('User');
  });

  it('normalizes underscores in formatStaffName', () => {
    expect(formatStaffName('lab_staff1')).toBe('lab staff1');
    expect(formatStaffName('')).toBe('User');
  });

  it('renders KS avatar initials for Dr. Kishore Singh and handles guide + logout', async () => {
    axios.post.mockResolvedValueOnce({ status: 200 });
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

    render(
      <ChakraProvider>
        <AppHeader
          title="Doctor Dashboard"
          displayName="Dr. Kishore Singh"
          guideUrl="/guides/doctor.html"
        />
      </ChakraProvider>
    );

    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome, Dr. Kishore Singh')).toBeInTheDocument();
    expect(screen.getByText('KS')).toBeInTheDocument();

    fireEvent.click(screen.getByText('User Guide'));
    expect(openSpy).toHaveBeenCalledWith('/guides/doctor.html', '_blank', 'noopener,noreferrer');

    fireEvent.click(screen.getByText('Logout'));
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringMatching(/\/logout$/),
        { session_id: 'sess-456' },
        { headers: { Authorization: 'Bearer tok-123' } }
      );
    });

    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('session_id')).toBeNull();
    expect(window.location.href).toBe('/login');
    openSpy.mockRestore();
  });

  it('renders raw username without Welcome when showWelcome is false and handles failed logout gracefully', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.post.mockRejectedValueOnce(new Error('Network error'));

    render(
      <ChakraProvider>
        <AppHeader title="Medical Store" username="counter1" showWelcome={false} />
      </ChakraProvider>
    );

    expect(screen.getByText('counter1')).toBeInTheDocument();
    expect(screen.queryByText(/Welcome,/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Logout'));
    await waitFor(() => {
      expect(window.location.href).toBe('/login');
    });

    expect(errorSpy).toHaveBeenCalledWith('Logout failed:', expect.any(Error));
    errorSpy.mockRestore();
  });

  it('renders mobile navigation drawer trigger when wrapped in MobileNavProvider', () => {
    render(
      <ChakraProvider>
        <MobileNavProvider>
          <AppHeader title="Admin Dashboard" username="admin1" />
        </MobileNavProvider>
      </ChakraProvider>
    );

    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toBeInTheDocument();
  });
});
