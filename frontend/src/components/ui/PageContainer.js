import React from 'react';
import { Box } from '@chakra-ui/react';

export default function PageContainer({
  children,
  maxW = '1440px',
  p = { base: 4, md: 6 },
  bg = 'bg.canvas',
  as = 'main',
  ...rest
}) {
  return (
    <Box as={as} flex="1" overflowY="auto" bg={bg} p={p} w="100%" {...rest}>
      <Box w="full" maxW={maxW} mx="auto">
        {children}
      </Box>
    </Box>
  );
}
