/**
 * Business details the app's seed puts in the footer and contact page
 * (task 4.2). Every value is SAMPLE data, as Himanshu decided ("keep dummy
 * data for all"). The WhatsApp number follows the dummy default
 * +91 00000 00000, which the Tech Lead confirmed.
 */
export const DUMMY_WHATSAPP_DIGITS = "910000000000";

export const SEED_BUSINESS_DETAILS = {
  phone: "SAMPLE-+91 00000 00000",
  email: "SAMPLE-support@sample.invalid",
  hours: "SAMPLE-Mon to Sat, 10 am to 6 pm",
  legalName: "SAMPLE-Masala Co. Private Limited",
  registeredAddress: "SAMPLE-1 Sample Street, Hathras, Uttar Pradesh 204101",
  dispatchAddress: "SAMPLE-2 Sample Godown Road, Hathras, Uttar Pradesh 204101",
  fssaiLicence: "SAMPLE-FSSAI-000",
  grievanceOfficerName: "SAMPLE-Sample Officer",
  grievanceOfficerDesignation: "SAMPLE-Grievance Officer",
  grievanceOfficerEmail: "SAMPLE-grievance@sample.invalid",
  grievanceOfficerPhone: "SAMPLE-+91 00000 00000",
} as const;

/** Field → its label, as the footer and contact page show it, in each group. */
export const DETAIL_GROUPS = {
  "Contact us": { phone: "Phone", whatsapp: "WhatsApp", email: "Email", hours: "Hours" },
  "Business details": {
    legalName: "Legal name",
    registeredAddress: "Registered office",
    dispatchAddress: "Dispatch address",
    fssaiLicence: "FSSAI licence no.",
  },
  "Grievance officer": {
    grievanceOfficerName: "Name",
    grievanceOfficerDesignation: "Designation",
    grievanceOfficerEmail: "Email",
    grievanceOfficerPhone: "Phone",
  },
} as const;

/** Shop pages in develop today that carry the footer, for "every footer" checks. */
export const PAGES_WITH_FOOTER = ["/en", "/hi", "/en/contact", "/hi/contact", "/en/preview/privacy-notice"];
