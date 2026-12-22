import React from 'react';
import { Box } from '@chakra-ui/react';

export default function SectionCard({
  children,
  p = { base: 4, md: 6 },
  bg = 'white',
  ...rest
}) {
  return (
    <Box
      bg={bg}
      borderRadius="xl"
      border="1px solid"
      borderColor="gray.200"
      boxShadow="sm"
      p={p}
      {...rest}
    >
      {children}
    </Box>
  );
}
