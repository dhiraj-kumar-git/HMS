import React from 'react';
import { render, screen } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import theme from '../../theme';
import { PageContainer, SectionCard, StatusBadge, getStatusMeta } from './index';

describe('Shared BITS UI Primitives', () => {
  const renderWithTheme = (ui) =>
    render(<ChakraProvider theme={theme}>{ui}</ChakraProvider>);

  it('renders PageContainer and SectionCard children cleanly', () => {
    renderWithTheme(
      <PageContainer maxW="1200px">
        <SectionCard>
          <span>Clinical Content</span>
        </SectionCard>
      </PageContainer>
    );

    expect(screen.getByText('Clinical Content')).toBeInTheDocument();
  });

  it('maps known and unknown statuses cleanly via StatusBadge and getStatusMeta', () => {
    expect(getStatusMeta('checked_in')).toEqual({ colorScheme: 'blue', label: 'Checked In' });
    expect(getStatusMeta('custom_state')).toEqual({ colorScheme: 'gray', label: 'Custom State' });
    expect(getStatusMeta('')).toEqual({ colorScheme: 'gray', label: 'Unknown' });

    renderWithTheme(
      <>
        <StatusBadge status="completed" />
        <StatusBadge status="cancelled" />
        <StatusBadge status="pending" label="Custom Pending" />
      </>
    );

    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Custom Pending')).toBeInTheDocument();
  });
});
