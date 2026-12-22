import React from "react";
import { Box, Flex, Heading, Text, VStack, SimpleGrid, Icon } from "@chakra-ui/react";
import { FiUsers, FiUserCheck } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import AppHeader from "../../components/AppHeader";

const RegistrationTile = ({ title, description, icon, onClick, colorScheme }) => {
  return (
    <Box
      as="button"
      onClick={onClick}
      w="100%"
      p={8}
      bg="white"
      borderRadius="xl"
      boxShadow="lg"
      transition="all 0.3s ease"
      borderTop="4px solid"
      borderTopColor={`${colorScheme}.500`}
      _hover={{ transform: "translateY(-5px)", boxShadow: "2xl" }}
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      textAlign="center"
      gap={4}
    >
      <Flex
        w={16}
        h={16}
        borderRadius="full"
        bg={`${colorScheme}.100`}
        color={`${colorScheme}.600`}
        align="center"
        justify="center"
      >
        <Icon as={icon} boxSize={8} />
      </Flex>
      <VStack spacing={2}>
        <Heading size="md" color="gray.700">
          {title}
        </Heading>
        <Text color="gray.500" fontSize="sm">
          {description}
        </Text>
      </VStack>
    </Box>
  );
};

export default function ReceptionistRegistration() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");

  return (
    <Flex direction="column" h="100vh" bg="gray.50" overflow="hidden">
      <AppHeader title="Register Patient" username={username} guideUrl="/guides/receptionist.html" />

      {/* Main Content Area */}
      <Box p={{ base: "4", md: "8" }} flex="1" overflowY="auto">
        <VStack spacing={8} maxW="1000px" mx="auto" w="100%">
          <Box textAlign="center" mb={4}>
            <Heading size="lg" color="gray.800" mb={2}>
              Select Registration Type
            </Heading>
            <Text color="gray.600">
              Please choose the category for the patient you are registering today.
            </Text>
          </Box>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={8} w="100%">
            <RegistrationTile
              title="Student & Visitors"
              description="Register a new student, alumni, or general visitor into the system."
              icon={FiUsers}
              colorScheme="blue"
              onClick={() => navigate("/receptionist/register-student")}
            />
            <RegistrationTile
              title="Faculty & Staff"
              description="Register a faculty/staff member and add their dependants."
              icon={FiUserCheck}
              colorScheme="teal"
              onClick={() => navigate("/receptionist/register-staff")}
            />
          </SimpleGrid>
        </VStack>
      </Box>
    </Flex>
  );
}
