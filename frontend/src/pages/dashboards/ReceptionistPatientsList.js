import React from "react";
import { Flex } from "@chakra-ui/react";
import PatientsList from "../patients/PatientsList";
import AppHeader from "../../components/AppHeader";
import { PageContainer } from "../../components/ui";

export default function ReceptionistPatientsList() {
  const username = localStorage.getItem("username");

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader title="Patient Directory" username={username} guideUrl="/guides/receptionist.html" />

      <PageContainer maxW="1200px">
        <PatientsList />
      </PageContainer>
    </Flex>
  );
}
