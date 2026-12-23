import React from 'react';
import { Flex } from '@chakra-ui/react';

export default function ToolbarBand({ children, mb = 4, ...rest }) {
  return (
    <Flex
      bg="bg.subtle"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="xl"
      p={3.5}
      mb={mb}
      justify="space-between"
      align={{ base: 'stretch', md: 'center' }}
      direction={{ base: 'column', md: 'row' }}
      wrap="wrap"
      gap={3}
      {...rest}
    >
      {children}
    </Flex>
  );
}
