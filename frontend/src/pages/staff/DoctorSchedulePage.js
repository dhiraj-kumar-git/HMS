import React, { useState, useEffect } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  HStack,
  Input,
  SimpleGrid,
  Badge,
} from "@chakra-ui/react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import BASE_URL from "../../utils/Config";
import AppHeader from "../../components/AppHeader";
import { PageContainer, SectionCard, ToolbarBand } from "../../components/ui";
import { isFullTimeDoctor } from "../../utils/scheduleHelpers";

export default function DoctorSchedulePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const fromDashboard = location.state?.fromDashboard || false; // check flag
  const isAdminEmbedded = location.pathname.startsWith("/admin");
  const [viewMode, setViewMode] = useState("list"); // "calendar" | "list"
  const [showAllDoctors, setShowAllDoctors] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [doctorsData, setDoctorsData] = useState([]);

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const response = await axios.get(`${BASE_URL}/public/doctors`);
        setDoctorsData(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error("Error fetching doctor schedule", err);
      }
    };
    fetchDoctors();
  }, []);

  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const schedule = {
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
    Saturday: [],
    Sunday: [],
  };

  doctorsData
    .filter((doc) => showAllDoctors || !isFullTimeDoctor(doc))
    .forEach((doc) => {
      if (doc.schedule && doc.schedule.length > 0) {
        doc.schedule.forEach((shift) => {
          (shift.duty_days || []).forEach((day) => {
            if (schedule[day]) {
              schedule[day].push({
                name: `${doc.display_name} (${doc.department || "General"})`,
                time: `${shift.start_time} - ${shift.end_time}`,
              });
            }
          });
        });
      }
    });

  // Convert schedule into doctor-based list
  const doctorList = [];
  days.forEach((day) => {
    schedule[day].forEach((entry) => {
      doctorList.push({ ...entry, day });
    });
  });

  const groupedByDoctor = doctorList.reduce((acc, entry) => {
    if (!acc[entry.name]) acc[entry.name] = [];
    acc[entry.name].push({ day: entry.day, time: entry.time });
    return acc;
  }, {});
  const sortedDoctors = Object.keys(groupedByDoctor).sort();

  // Filter function for search (matches name or department)
  const matchesSearch = (text) =>
    text.toLowerCase().includes(searchTerm.toLowerCase());

  // Filtered doctors for list view
  const filteredDoctors = sortedDoctors.filter((docName) =>
    matchesSearch(docName)
  );

  const scheduleContent = (
    <>
      <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" color="brand.800">Visiting Doctor Schedule</Heading>
          <Text fontSize="sm" color="gray.600">
            Weekly consulting schedule for visiting specialists
          </Text>
        </Box>
        <HStack spacing={2} wrap="wrap">
          <Button
            size="sm"
            variant={showAllDoctors ? "solid" : "outline"}
            colorScheme="gray"
            onClick={() => setShowAllDoctors((prev) => !prev)}
          >
            {showAllDoctors ? "Showing All Doctors" : "Visiting Only"}
          </Button>
          <Button
            size="sm"
            colorScheme={viewMode === "calendar" ? "brand" : "gray"}
            variant={viewMode === "calendar" ? "solid" : "outline"}
            onClick={() => setViewMode("calendar")}
          >
            Calendar View
          </Button>
          <Button
            size="sm"
            colorScheme={viewMode === "list" ? "brand" : "gray"}
            variant={viewMode === "list" ? "solid" : "outline"}
            onClick={() => setViewMode("list")}
          >
            List View
          </Button>
        </HStack>
      </Flex>

      <ToolbarBand>
        <Input
          id="doctor-schedule-search"
          name="search"
          aria-label="Search by doctor name or department"
          placeholder="Search by doctor name or department..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          maxW={{ base: "100%", md: "360px" }}
        />
        <Badge colorScheme="brand" variant="subtle" px={3} py={1} borderRadius="full">
          {filteredDoctors.length} Doctor{filteredDoctors.length === 1 ? "" : "s"}
        </Badge>
      </ToolbarBand>

      {/* Calendar View — responsive grid with zero horizontal scroll */}
      {viewMode === "calendar" && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4, xl: 7 }} spacing={3}>
          {days.map((day) => {
            const filteredEvents = schedule[day].filter((event) =>
              matchesSearch(event.name)
            );
            return (
              <SectionCard key={day} p={3}>
                <Text
                  fontWeight="bold"
                  fontSize="sm"
                  textAlign="center"
                  mb={3}
                  pb={2}
                  borderBottom="2px solid"
                  borderColor="brand.100"
                  color="brand.800"
                >
                  {day}
                </Text>
                {filteredEvents.length > 0 ? (
                  filteredEvents.map((event, i) => (
                    <Box
                      key={i}
                      bg="brand.50"
                      borderLeft="3px solid"
                      borderColor="brand.600"
                      borderRadius="md"
                      p={2}
                      mb={2}
                    >
                      <Text fontSize="xs" fontWeight="bold" color="brand.800">
                        {event.time}
                      </Text>
                      <Text fontSize="xs" color="gray.700">{event.name}</Text>
                    </Box>
                  ))
                ) : (
                  <Text fontSize="xs" color="gray.400" textAlign="center" py={2}>
                    No Doctors
                  </Text>
                )}
              </SectionCard>
            );
          })}
        </SimpleGrid>
      )}

      {/* List View */}
      {viewMode === "list" && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
          {filteredDoctors.length > 0 ? (
            filteredDoctors.map((docName) => (
              <SectionCard key={docName} p={4}>
                <Text fontWeight="bold" fontSize="sm" color="brand.800" mb={2} pb={1.5} borderBottom="1px solid" borderColor="gray.100">
                  {docName}
                </Text>
                {groupedByDoctor[docName].map((entry, idx) => (
                  <Text key={idx} fontSize="xs" py={0.5} color="gray.700">
                    {`${entry.day}: ${entry.time}`}
                  </Text>
                ))}
              </SectionCard>
            ))
          ) : (
            <SectionCard gridColumn="1 / -1">
              <Text fontSize="sm" color="gray.500" textAlign="center">
                No doctors found
              </Text>
            </SectionCard>
          )}
        </SimpleGrid>
      )}

      {fromDashboard && (
        <Box textAlign="center" mt={6}>
          <Button colorScheme="brand" onClick={() => navigate("/")}>
            Back to Register Patient
          </Button>
        </Box>
      )}
    </>
  );

  if (isAdminEmbedded) {
    return <Box maxW="1440px" w="full" mx="auto">{scheduleContent}</Box>;
  }

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      {localStorage.getItem("token") && (
        <AppHeader
          title="Doctor Schedule"
          guideUrl={localStorage.getItem("role") === "receptionist" ? "/guides/receptionist.html" : undefined}
        />
      )}
      <PageContainer>
        {scheduleContent}
      </PageContainer>
    </Flex>
  );
}
