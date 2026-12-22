import React from "react";
import { Box, Flex } from "@chakra-ui/react";
import PatientsList from "../patients/PatientsList";
import AppHeader from "../../components/AppHeader";

export default function ReceptionistPatientsList() {
  const username = localStorage.getItem("username");

  return (
    <Flex direction="column" h="100vh" bg="gray.50" overflow="hidden">
      <AppHeader title="Patient Directory" username={username} guideUrl="/guides/receptionist.html" />

      {/* Main Content Area */}
      <Box p={{ base: "4", md: "6" }} flex="1" overflowY="auto">
        <PatientsList />
      </Box>
    </Flex>
  );
}
