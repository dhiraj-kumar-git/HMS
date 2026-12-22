import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  FormHelperText,
  Input,
  Checkbox,
  Textarea,
  Heading,
  VStack,
  SimpleGrid,
  Divider,
  Text,
  Flex,
  useToast,
  useColorModeValue,
} from '@chakra-ui/react';
import axios from 'axios';
import BASE_URL from '../../utils/Config';
import AppHeader from '../../components/AppHeader';

function AddMedicine() {
  // Initial form state for adding medicine
  const [formData, setFormData] = useState({
    item_name: '',
    unit: '',
    unit_detail: '',
    item_no: '',
    sale_rate: '',
    hsn: '',
    gst_rate: '',
    cess: '',
    gst_category: '',
    nil_rated: false,
    non_gst_item: false,
    for_web: false,
    manufacturer: '',
    location: '',
    schedule: '',
    main_image1: '',
    main_image2: '',
    detail: '',
    ean_bar_code: '',
    no_med_rem: false,
    linked_item_store: '',
    qty: '',
    medicine_type: '',
    manufacture_date: '',
    expiry_date: '',
    batch_number: '',
    storage_conditions: '',
  });

  const toast = useToast();

  // Get logged in username (or fallback)
  const loginUsername = localStorage.getItem('username') || 'User';

  // Change handling for form inputs
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const isValidExpiryDate = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return false;
    const slashMatch = s.match(/^(\d{1,2})\/(\d{2,4})$/);
    if (slashMatch) {
      const month = parseInt(slashMatch[1], 10);
      return month >= 1 && month <= 12;
    }
    const isoMonthMatch = s.match(/^(\d{4})-(\d{2})$/);
    if (isoMonthMatch) {
      const month = parseInt(isoMonthMatch[2], 10);
      return month >= 1 && month <= 12;
    }
    const isoFullMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoFullMatch) {
      const year = parseInt(isoFullMatch[1], 10);
      const month = parseInt(isoFullMatch[2], 10);
      const day = parseInt(isoFullMatch[3], 10);
      const dt = new Date(Date.UTC(year, month - 1, day));
      return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
    }
    return false;
  };

  // Handle submission with axios POST call to add medicine, showing a toast on success/error.
  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedName = String(formData.item_name || '').trim();
    const trimmedBatch = String(formData.batch_number || '').trim();
    const trimmedExpiry = String(formData.expiry_date || '').trim();
    const parsedQty = Number(formData.qty);
    const parsedRate = Number(formData.sale_rate);

    let validationError = '';
    if (!trimmedName) {
      validationError = 'Item Name is required.';
    } else if (formData.qty === '' || !Number.isInteger(parsedQty) || parsedQty < 0) {
      validationError = 'Quantity must be a whole number (0 or greater).';
    } else if (!trimmedBatch) {
      validationError = 'Batch Number is required.';
    } else if (!isValidExpiryDate(trimmedExpiry)) {
      validationError = 'Expiry Date is required in MM/YY or YYYY-MM-DD format.';
    } else if (formData.sale_rate === '' || !Number.isFinite(parsedRate) || parsedRate <= 0) {
      validationError = 'Sale Rate must be greater than 0.';
    }

    if (validationError) {
      toast({
        title: 'Validation Error',
        description: validationError,
        status: 'warning',
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const payload = {
        ...formData,
        item_name: trimmedName,
        batch_number: trimmedBatch,
        expiry_date: trimmedExpiry,
        qty: parsedQty,
        sale_rate: parsedRate,
      };
      const response = await axios.post(`${BASE_URL}/inventory/add`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast({
        title: 'Medicine Added',
        description: `Medicine added successfully with ID: ${response.data.medicine_id}`,
        status: 'success',
        duration: 5000,
        isClosable: true,
      });
      // Reset form after success
      setFormData({
        item_name: '',
        unit: '',
        unit_detail: '',
        item_no: '',
        sale_rate: '',
        hsn: '',
        gst_rate: '',
        cess: '',
        gst_category: '',
        nil_rated: false,
        non_gst_item: false,
        for_web: false,
        manufacturer: '',
        location: '',
        schedule: '',
        main_image1: '',
        main_image2: '',
        detail: '',
        ean_bar_code: '',
        no_med_rem: false,
        linked_item_store: '',
        qty: '',
        medicine_type: '',
        manufacture_date: '',
        expiry_date: '',
        batch_number: '',
        storage_conditions: '',
      });
    } catch (error) {
      toast({
        title: 'Error Adding Medicine',
        description: error.response?.data?.error || 'An error occurred',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  // Header logout handling
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    window.location.href = '/login';
  };

  // Define theme colors for consistency.
  const bgColor = useColorModeValue('gray.50', 'gray.700');
  const cardBg = useColorModeValue('white', 'gray.800');

  return (
    <Flex direction="column" minH="100vh" bg={bgColor}>
      <AppHeader
        title="Medical Store - Add Medicine"
        username={loginUsername}
        onLogout={handleLogout}
        showWelcome={false}
        sticky
        avatarSize="xs"
        buttonSize="sm"
        px={{ base: 2, md: 3 }}
      />

      {/* Main Content Container */}
      <Box as="main" flex="1" p={{ base: '4', md: '6' }}>
        {/* Card Container with its own scrolling */}
        <Box
          maxW="container.md"
          mx="auto"
          bg={cardBg}
          boxShadow="md"
          borderRadius="2xl"
          p={8}
          maxH="calc(100vh - 100px)"
          overflowY="auto"
        >
          <Heading mb={6} textAlign="center" color="blue.800">
            Add Medicine
          </Heading>
          <form onSubmit={handleSubmit} noValidate>
            <VStack spacing={6} align="stretch">
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="blue.700" textTransform="uppercase" mb={3}>
                  Basic Information &amp; Stock
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl id="med-item-name" isRequired>
                    <FormLabel>Item Name</FormLabel>
                    <Input id="med-item-name" name="item_name" value={formData.item_name} onChange={handleChange} placeholder="Item Name" />
                  </FormControl>
                  <FormControl id="med-manufacturer">
                    <FormLabel>Manufacturer</FormLabel>
                    <Input id="med-manufacturer" name="manufacturer" value={formData.manufacturer} onChange={handleChange} placeholder="Manufacturer" />
                  </FormControl>
                  <FormControl id="med-type">
                    <FormLabel>Medicine Type</FormLabel>
                    <Input
                      id="med-type"
                      name="medicine_type"
                      value={formData.medicine_type}
                      onChange={handleChange}
                      placeholder="e.g. Narcotics, Psychotropics"
                    />
                  </FormControl>
                  <FormControl id="med-qty" isRequired>
                    <FormLabel>Quantity</FormLabel>
                    <Input id="med-qty" name="qty" value={formData.qty} onChange={handleChange} placeholder="Quantity" type="number" min="0" step="1" />
                  </FormControl>
                  <FormControl id="med-batch-number" isRequired>
                    <FormLabel>Batch Number</FormLabel>
                    <Input id="med-batch-number" name="batch_number" value={formData.batch_number} onChange={handleChange} placeholder="Batch Number" />
                  </FormControl>
                  <FormControl id="med-location">
                    <FormLabel>Location</FormLabel>
                    <Input id="med-location" name="location" value={formData.location} onChange={handleChange} placeholder="Rack / Shelf" />
                  </FormControl>
                  <FormControl id="med-mfg-date">
                    <FormLabel>Manufacture Date</FormLabel>
                    <Input id="med-mfg-date" name="manufacture_date" value={formData.manufacture_date} onChange={handleChange} placeholder="YYYY-MM-DD" />
                  </FormControl>
                  <FormControl id="med-expiry-date" isRequired>
                    <FormLabel>Expiry Date</FormLabel>
                    <Input id="med-expiry-date" name="expiry_date" value={formData.expiry_date} onChange={handleChange} placeholder="MM/YY or YYYY-MM-DD" />
                    <FormHelperText>Format: MM/YY or YYYY-MM-DD</FormHelperText>
                  </FormControl>
                  <FormControl id="med-schedule">
                    <FormLabel>Schedule</FormLabel>
                    <Input id="med-schedule" name="schedule" value={formData.schedule} onChange={handleChange} placeholder="Schedule" />
                  </FormControl>
                  <FormControl id="med-storage">
                    <FormLabel>Storage Conditions</FormLabel>
                    <Input id="med-storage" name="storage_conditions" value={formData.storage_conditions} onChange={handleChange} placeholder="Storage Conditions" />
                  </FormControl>
                </SimpleGrid>
              </Box>

              <Divider />

              <Box>
                <Text fontSize="sm" fontWeight="bold" color="blue.700" textTransform="uppercase" mb={3}>
                  Pricing, Units &amp; GST
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl id="med-sale-rate" isRequired>
                    <FormLabel>Sale Rate</FormLabel>
                    <Input id="med-sale-rate" name="sale_rate" value={formData.sale_rate} onChange={handleChange} placeholder="Sale Rate" type="number" min="0.01" step="0.01" />
                    <FormHelperText>Price per unit/pack in ₹</FormHelperText>
                  </FormControl>
                  <FormControl>
                    <FormLabel>Unit</FormLabel>
                    <Input name="unit" value={formData.unit} onChange={handleChange} placeholder="e.g. Strip, Bottle, Tablet" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Unit Detail</FormLabel>
                    <Input name="unit_detail" value={formData.unit_detail} onChange={handleChange} placeholder="e.g. 10 Tablets / Strip" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>HSN</FormLabel>
                    <Input name="hsn" value={formData.hsn} onChange={handleChange} placeholder="HSN" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>GST Rate</FormLabel>
                    <Input name="gst_rate" value={formData.gst_rate} onChange={handleChange} placeholder="GST Rate (%)" type="number" step="0.01" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Cess</FormLabel>
                    <Input name="cess" value={formData.cess} onChange={handleChange} placeholder="Cess" type="number" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>GST Category</FormLabel>
                    <Input name="gst_category" value={formData.gst_category} onChange={handleChange} placeholder="GST Category" />
                  </FormControl>
                  <Flex align="center" gap={6} pt={{ md: 6 }}>
                    <Checkbox name="nil_rated" isChecked={formData.nil_rated} onChange={handleChange}>
                      Nil Rated?
                    </Checkbox>
                    <Checkbox name="non_gst_item" isChecked={formData.non_gst_item} onChange={handleChange}>
                      Non GST Item?
                    </Checkbox>
                  </Flex>
                </SimpleGrid>
              </Box>

              <Divider />

              <Box>
                <Text fontSize="sm" fontWeight="bold" color="blue.700" textTransform="uppercase" mb={3}>
                  Additional Catalog Details
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel>Item No</FormLabel>
                    <Input name="item_no" value={formData.item_no} onChange={handleChange} placeholder="Item Number" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>EAN/Bar Code</FormLabel>
                    <Input name="ean_bar_code" value={formData.ean_bar_code} onChange={handleChange} placeholder="EAN/Bar Code" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Linked Item (Store)</FormLabel>
                    <Input name="linked_item_store" value={formData.linked_item_store} onChange={handleChange} placeholder="Linked Item" />
                  </FormControl>
                  <Flex align="center" gap={6} pt={{ md: 6 }}>
                    <Checkbox name="for_web" isChecked={formData.for_web} onChange={handleChange}>
                      For Web?
                    </Checkbox>
                    <Checkbox name="no_med_rem" isChecked={formData.no_med_rem} onChange={handleChange}>
                      No Med Rem?
                    </Checkbox>
                  </Flex>
                  <FormControl>
                    <FormLabel>Main Image 1</FormLabel>
                    <Input name="main_image1" value={formData.main_image1} onChange={handleChange} placeholder="Main Image 1 URL" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Main Image 2</FormLabel>
                    <Input name="main_image2" value={formData.main_image2} onChange={handleChange} placeholder="Main Image 2 URL" />
                  </FormControl>
                </SimpleGrid>
                <FormControl mt={4}>
                  <FormLabel>Detail</FormLabel>
                  <Textarea name="detail" value={formData.detail} onChange={handleChange} placeholder="Detail" />
                </FormControl>
              </Box>

              <Button colorScheme="blue" type="submit" width="full" size="lg">
                Add Medicine
              </Button>
            </VStack>
          </form>
        </Box>
      </Box>
    </Flex>
  );
}

export default AddMedicine;
