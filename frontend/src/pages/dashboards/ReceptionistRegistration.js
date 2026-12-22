import React from "react";
import { Box, Flex, Heading, Text, VStack, SimpleGrid, Icon } from "@chakra-ui/react";
import { FiUsers, FiUserCheck } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import AppHeader from "../../components/AppHeader";
import { PageContainer } from "../../components/ui";

const RegistrationTile = ({ title, description, icon, onClick, accentScheme = "brand" }) => {
  return (
    <Box
      as="button"
      onClick={onClick}
      w="100%"
      p={8}
      bg="white"
      borderRadius="xl"
      border="1px solid"
      borderColor="gray.200"
      boxShadow="sm"
      transition="all 0.2s ease"
      borderTop="4px solid"
      borderTopColor={`${accentScheme}.600`}
      _hover={{ transform: "translateY(-3px)", boxShadow: "lg", borderColor: `${accentScheme}.300` }}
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
        bg={`${accentScheme}.50`}
        color={`${accentScheme}.600`}
        align="center"
        justify="center"
      >
        <Icon as={icon} boxSize={8} />
      </Flex>
      <VStack spacing={2}>
        <Heading size="md" color="brand.800">
          {title}
        </Heading>
        <Text color="gray.600" fontSize="sm">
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
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader title="Register Patient" username={username} guideUrl="/guides/receptionist.html" />

      <PageContainer maxW="1000px" py={{ base: 6, md: 10 }}>
        <VStack spacing={8} w="100%">
          <Box textAlign="center" mb={2}>
            <Heading size="lg" color="brand.800" mb={2}>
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
              accentScheme="brand"
              onClick={() => navigate("/receptionist/register-student")}
            />
            <RegistrationTile
              title="Faculty & Staff"
              description="Register a faculty/staff member and add their dependants."
              icon={FiUserCheck}
              accentScheme="bitsGold"
              onClick={() => navigate("/receptionist/register-staff")}
            />
          </SimpleGrid>
        </VStack>
      </PageContainer>
    </Flex>
  );
}
