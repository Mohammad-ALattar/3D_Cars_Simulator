import { describe, expect, it } from 'vitest';

import { leadCustomerSchema } from '@/lib/leads/schema';

const customer = {
  fullName: 'Sara Haddad',
  email: 'sara@example.test',
  phone: '+962 7 9000 0000',
  city: 'Amman, Abdoun',
  zip: '',
};

describe('lead customer', () => {
  it('requires a city / area; the ZIP is optional', () => {
    expect(leadCustomerSchema.safeParse(customer).success).toBe(true);
    const noCity = leadCustomerSchema.safeParse({ ...customer, city: ' ' });
    expect(noCity.success).toBe(false);
    expect(noCity.error?.issues[0]?.message).toBe('city_required');
  });

  it('caps the optional ZIP', () => {
    expect(leadCustomerSchema.safeParse({ ...customer, zip: '11953' }).success).toBe(true);
    expect(leadCustomerSchema.safeParse({ ...customer, zip: 'x'.repeat(13) }).success).toBe(false);
  });
});
