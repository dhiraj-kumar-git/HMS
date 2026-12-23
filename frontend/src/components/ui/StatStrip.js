import React from 'react';
import { Box, Flex, Icon, SimpleGrid, Text } from '@chakra-ui/react';

export function KpiCard({ label, value, helper, icon, accent = 'brand', onClick, isActive }) {
  return (
    <Box
      as={onClick ? 'button' : 'div'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      textAlign="left"
      bg="white"
      borderRadius="xl"
      border="1px solid"
      borderColor={isActive ? `${accent}.400` : 'gray.200'}
      borderLeft="4px solid"
      borderLeftColor={`${accent}.500`}
      boxShadow={isActive ? 'md' : 'xs'}
      px={4}
      py={3}
      transition="all 0.15s ease"
      _hover={onClick ? { boxShadow: 'md', borderColor: `${accent}.300` } : undefined}
      w="100%"
    >
      <Flex align="center" justify="space-between" gap={3}>
        <Box minW={0}>
          <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="0.04em" color="gray.500" noOfLines={1}>
            {label}
          </Text>
          <Text fontSize="2xl" fontWeight="extrabold" color="brand.900" lineHeight="1.2" mt={0.5}>
            {value}
          </Text>
          {helper && (
            <Text fontSize="xs" color="gray.500" mt={0.5} noOfLines={1}>
              {helper}
            </Text>
          )}
        </Box>
        {icon && (
          <Flex
            w={10}
            h={10}
            borderRadius="lg"
            bg={`${accent}.50`}
            color={`${accent}.600`}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <Icon as={icon} boxSize={5} />
          </Flex>
        )}
      </Flex>
    </Box>
  );
}

export default function StatStrip({ items = [], columns, mb = 5 }) {
  if (!items || items.length === 0) return null;
  const cols = columns || { base: 1, sm: 2, lg: Math.min(items.length, 4) };
  return (
    <SimpleGrid columns={cols} spacing={4} mb={mb}>
      {items.map((item) => (
        <KpiCard key={item.label} {...item} />
      ))}
    </SimpleGrid>
  );
}
