import React from "react";
import { Box, Flex, Heading } from "@chakra-ui/react";
import ReceptionistQueue from "./ReceptionistQueue";
import AppHeader from "../../components/AppHeader";

export default function ReceptionistDashboard() {
  const username = localStorage.getItem("username");

  return (
    <Flex direction="column" h="100vh" bg="gray.50" overflow="hidden">
      <AppHeader
        title="Receptionist Dashboard"
        username={username}
        guideUrl="/guides/receptionist.html"
      />

      {/* Main Content Area */}
      <Box p={{ base: "4", md: "6" }} flex="1" overflowY="auto">
        <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
          <Heading size="md" mb={4}>Appointments Dashboard</Heading>
          <ReceptionistQueue />
        </Box>
      </Box>
    </Flex>
  );
}
