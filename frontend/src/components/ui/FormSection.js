import React from 'react';
import { Box, Flex, Icon, Text } from '@chakra-ui/react';

export default function FormSection({ title, subtitle, icon, accent = 'brand', children, ...rest }) {
  return (
    <Box
      bg="white"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="xl"
      overflow="hidden"
      boxShadow="xs"
      {...rest}
    >
      <Flex
        bg="bg.subtle"
        borderBottom="1px solid"
        borderColor="gray.200"
        borderLeft="4px solid"
        borderLeftColor={`${accent}.600`}
        px={4}
        py={2.5}
        align="center"
        gap={2.5}
      >
        {icon && <Icon as={icon} color={`${accent}.600`} boxSize={4} />}
        <Box>
          <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="0.04em" color="brand.800">
            {title}
          </Text>
          {subtitle && (
            <Text fontSize="11px" color="gray.500">
              {subtitle}
            </Text>
          )}
        </Box>
      </Flex>
      <Box p={4}>{children}</Box>
    </Box>
  );
}
