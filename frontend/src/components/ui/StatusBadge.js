import React from 'react';
import { Badge } from '@chakra-ui/react';

const STATUS_MAP = {
  booked: { colorScheme: 'yellow', label: 'Booked' },
  confirmed: { colorScheme: 'green', label: 'Confirmed' },
  checked_in: { colorScheme: 'blue', label: 'Checked In' },
  consultation: { colorScheme: 'orange', label: 'In Consultation' },
  'consultation completed': { colorScheme: 'blue', label: 'Consultation Completed' },
  'lab test pending': { colorScheme: 'purple', label: 'Lab Test Pending' },
  awaiting_payment: { colorScheme: 'orange', label: 'Awaiting Payment' },
  pending: { colorScheme: 'orange', label: 'Pending' },
  in_progress: { colorScheme: 'blue', label: 'In Progress' },
  partially_completed: { colorScheme: 'purple', label: 'Partially Completed' },
  completed: { colorScheme: 'green', label: 'Completed' },
  paid: { colorScheme: 'green', label: 'Paid' },
  active: { colorScheme: 'green', label: 'Active' },
  cancelled: { colorScheme: 'red', label: 'Cancelled' },
  no_show: { colorScheme: 'red', label: 'No Show' },
  expired: { colorScheme: 'red', label: 'Expired' },
  expiring_soon: { colorScheme: 'orange', label: 'Expiring Soon' },
  out_of_stock: { colorScheme: 'red', label: 'Out of Stock' },
  low_stock: { colorScheme: 'orange', label: 'Low Stock' },
};

export function getStatusMeta(status) {
  const key = String(status || '').trim().toLowerCase();
  if (STATUS_MAP[key]) {
    return STATUS_MAP[key];
  }
  const formatted = key
    ? key.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
    : 'Unknown';
  return { colorScheme: 'gray', label: formatted };
}

export default function StatusBadge({ status, label, colorScheme, ...props }) {
  const meta = getStatusMeta(status);
  return (
    <Badge
      colorScheme={colorScheme || meta.colorScheme}
      variant="subtle"
      textTransform="none"
      px={2.5}
      py={0.5}
      borderRadius="md"
      fontSize="xs"
      fontWeight="semibold"
      {...props}
    >
      {label || meta.label}
    </Badge>
  );
}
