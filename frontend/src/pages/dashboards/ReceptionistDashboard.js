import React from "react";
import { Flex, Heading } from "@chakra-ui/react";
import ReceptionistQueue from "./ReceptionistQueue";
import AppHeader from "../../components/AppHeader";
import { PageContainer, SectionCard } from "../../components/ui";

export default function ReceptionistDashboard() {
  const username = localStorage.getItem("username");

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader
        title="Receptionist Dashboard"
        username={username}
        guideUrl="/guides/receptionist.html"
      />

      <PageContainer>
        <SectionCard>
          <Heading size="md" color="brand.800" mb={4}>Appointments Dashboard</Heading>
          <ReceptionistQueue />
        </SectionCard>
      </PageContainer>
    </Flex>
  );
}
