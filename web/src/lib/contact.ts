import type { SiteSettings } from './types';

/*
 * Office contact details shown on the Contact page and in the footer. They are edited
 * in the admin (Site Settings → Footer); these values are only shown until the site
 * settings have loaded, and match the backend's defaults.
 */
export const OFFICE_ADDRESS = `JIH Women's Wing Kerala
Hira Centre, P. B No: 833
Mavoor Road, Near RP Mall
Calicut 4 - 673004`;
export const OFFICE_PHONE = '+91 9037406335';
export const OFFICE_EMAIL = 'jihwomenkerala@gmail.com';

/** The office phone, email and address from the site settings */
export function officeContact(settings: SiteSettings | undefined) {
  const footer = settings?.footer;
  return footer
    ? { phone: footer.phone, email: footer.email, address: footer.address }
    : { phone: OFFICE_PHONE, email: OFFICE_EMAIL, address: OFFICE_ADDRESS };
}

/** tel: link for a displayed number */
export const telHref = (phone: string) => `tel:${phone.replace(/\s+/g, '')}`;
