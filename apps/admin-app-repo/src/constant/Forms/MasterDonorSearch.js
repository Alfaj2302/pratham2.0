export const MasterDonorSearchSchema = {
  type: 'object',
  properties: {
    registeredDonorName: {
      type: 'string',
      title: 'Search Donor Name',
    },
  },
};

export const MasterDonorSearchUISchema = {
  'ui:order': ['registeredDonorName'],

  registeredDonorName: {
    'ui:widget': 'SearchTextFieldWidget',
  },
};
