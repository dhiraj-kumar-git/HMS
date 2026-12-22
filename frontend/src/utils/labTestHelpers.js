export const parseSubTestNames = (testName) => {
  const match = (testName || '').match(/\(([^)]+)\)/);
  if (match && match[1]) return match[1].split(',').map((s) => s.trim());
  return [];
};

export const findLabTestConfig = (configTests, nameOrId) => {
  if (!configTests || !nameOrId) return undefined;
  const target = nameOrId.toLowerCase();
  return configTests.find(
    (ct) => ct.test_name.toLowerCase() === target || ct.test_id === nameOrId
  );
};

export const isGroupLabTest = (cfg) =>
  Boolean(cfg && (cfg.sub_tests || (cfg.test_id && cfg.test_id.toLowerCase().startsWith('group'))));

const iterGroupComponents = (gCfg, configTests) => {
  if (gCfg.sub_tests) {
    return gCfg.sub_tests.map((st) => {
      const subCfg = configTests.find(
        (ct) => ct.test_name.toLowerCase() === st.name.toLowerCase()
      );
      return {
        name: st.name,
        referenceRange: subCfg?.reference_range || st.reference_range || '',
        units: subCfg?.units || st.units || '',
        hasConfig: true,
      };
    });
  }

  return parseSubTestNames(gCfg.test_name).map((ln) => {
    const sub = configTests.find((ct) => ct.test_name.toLowerCase() === ln.toLowerCase());
    return {
      name: ln,
      referenceRange: sub?.reference_range || '',
      units: sub?.units || '',
      hasConfig: Boolean(sub),
    };
  });
};

export const getNonRedundantLabTests = (patient, configTests) => {
  if (!patient || !patient.lab_tests) return [];

  const coveredNames = new Set();
  patient.lab_tests.forEach((lt) => {
    const gCfg = findLabTestConfig(configTests, lt.lab_test);
    if (!isGroupLabTest(gCfg)) return;

    iterGroupComponents(gCfg, configTests).forEach((comp) => {
      coveredNames.add(comp.name.toLowerCase());
      if (comp.referenceRange.includes(',')) {
        comp.referenceRange.split(',').map((s) => s.trim()).forEach((ref) => {
          coveredNames.add(ref.split(':')[0].toLowerCase());
        });
      }
    });
  });

  return patient.lab_tests.filter((lt) => {
    const subCfg = findLabTestConfig(configTests, lt.lab_test);
    if (isGroupLabTest(subCfg)) return true;
    return !coveredNames.has(lt.lab_test.toLowerCase());
  });
};

export const buildProcessedLabTests = (deduplicatedLabTests, configTests, drafts = {}) =>
  deduplicatedLabTests.map((t) => {
    const cfg = findLabTestConfig(configTests, t.lab_test);

    if (isGroupLabTest(cfg)) {
      const names = [];
      const details = [];
      iterGroupComponents(cfg, configTests).forEach((comp) => {
        if (comp.referenceRange.includes(',')) {
          names.push(comp.name);
          details.push({ isHeader: true, reference_range: '', units: '' });

          const refs = comp.referenceRange.split(',').map((s) => s.trim());
          const unitsArr = (comp.units || '').split(',').map((s) => s.trim());
          refs.forEach((ref, idx) => {
            names.push(ref.split(':')[0]);
            details.push({
              isSubField: true,
              reference_range: ref,
              units: unitsArr[idx] || 'N/A',
              parentName: comp.name,
            });
          });
        } else {
          names.push(comp.name);
          details.push({
            reference_range: comp.hasConfig ? (comp.referenceRange || 'N/A') : 'N/A',
            units: comp.hasConfig ? (comp.units || 'N/A') : 'N/A',
          });
        }
      });

      return {
        ...t,
        type: 'group',
        subTestNames: names,
        subResults: names.map((n, idx) => {
          const det = details[idx] || {};
          const draftKey = det.isSubField ? `${det.parentName} - ${n}` : n;
          return drafts[draftKey]?.value || drafts[n]?.value || '';
        }),
        groupReference: cfg.reference_range || (cfg.sub_tests ? 'See individual components' : undefined),
        groupUnits: cfg.units || (cfg.sub_tests ? 'Various' : undefined),
        subTestDetails: details,
      };
    }

    if (cfg && cfg.reference_range?.includes(',')) {
      const refs = cfg.reference_range.split(',').map((s) => s.trim());
      const unitsArr = cfg.units.split(',').map((s) => s.trim());
      return {
        ...t,
        type: 'multi',
        multiResults: refs.map((r) => drafts[r.split(':')[0]]?.value || ''),
        reference_ranges: refs,
        unitsArray: unitsArr,
      };
    }

    return {
      ...t,
      type: 'individual',
      result: drafts[t.lab_test]?.value || '',
      reference_range: cfg ? cfg.reference_range : 'N/A',
      units: cfg ? cfg.units : 'N/A',
    };
  });

const getExpectedDraftFields = (testName, configTests) => {
  const cfg = findLabTestConfig(configTests, testName);
  if (!cfg) return [{ fieldName: testName, prefix: null }];

  if (isGroupLabTest(cfg)) {
    const fields = [];
    iterGroupComponents(cfg, configTests).forEach((comp) => {
      if (comp.referenceRange.includes(',')) {
        comp.referenceRange.split(',').map((s) => s.trim()).forEach((r) => {
          fields.push({ fieldName: r.split(':')[0], prefix: comp.name });
        });
      } else {
        fields.push({ fieldName: comp.name, prefix: null });
      }
    });
    return fields;
  }

  if (cfg.reference_range && cfg.reference_range.includes(',')) {
    return cfg.reference_range.split(',').map((s) => ({
      fieldName: s.trim().split(':')[0],
      prefix: null,
    }));
  }

  return [{ fieldName: testName, prefix: null }];
};

const readDraftFieldValue = (draft, { fieldName, prefix }) => {
  const draftKey = prefix ? `${prefix} - ${fieldName}` : fieldName;
  return (draft[draftKey]?.value || draft[fieldName]?.value || '').trim();
};

export const isLabTestComplete = (test, patient, configTests) => {
  if (!test || !patient) return false;
  const hasFile = patient.lab_reports?.some(
    (r) => r.test_name && r.test_name.toLowerCase() === test.lab_test.toLowerCase() && r.s3_key
  );
  if (hasFile) return true;

  const draft = patient.lab_results_draft || {};
  const fields = getExpectedDraftFields(test.lab_test, configTests);
  return fields.every((field) => Boolean(readDraftFieldValue(draft, field)));
};

export const isPatientLabComplete = (patient, configTests) => {
  if (!patient || !patient.lab_tests) return false;
  const deduplicatedTests = getNonRedundantLabTests(patient, configTests);
  if (deduplicatedTests.length === 0) return false;
  return deduplicatedTests.every((lt) => isLabTestComplete(lt, patient, configTests));
};

export const hasLabDraftValues = (testName, patient, configTests) => {
  if (!patient || !patient.lab_results_draft) return false;
  const draft = patient.lab_results_draft;
  const fields = getExpectedDraftFields(testName, configTests);
  return fields.some((field) => Boolean(readDraftFieldValue(draft, field)));
};

export const getLabTestDraftStatus = (testName, patient, configTests) => {
  if (!patient || !patient.lab_results_draft) return 'pending';
  const draft = patient.lab_results_draft;
  const fields = getExpectedDraftFields(testName, configTests);
  const filledFields = fields.filter((field) => Boolean(readDraftFieldValue(draft, field))).length;

  if (filledFields === 0) return 'pending';
  if (filledFields === fields.length) return 'completed';
  return 'partial';
};
