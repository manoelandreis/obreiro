import { describe, expect, it } from 'vitest';
import { companySnapshot, paymentInfo } from './companySnapshot';
describe('dados da empresa nos orçamentos', () => {
  it('usa os campos das definições e compõe a morada', () => {
    expect(companySnapshot({ company_name: 'Obras', company_address: 'Rua A', company_postal_code: '1000-001', company_city: 'Lisboa', payment_holder: 'Obras Lda' })).toMatchObject({ name: 'Obras', address: 'Rua A, 1000-001 Lisboa', payment_holder: 'Obras Lda' });
  });
  it('não volta a mostrar métodos ocultos por fallback', () => {
    expect(companySnapshot({ payment_iban: 'PT50', payment_mbway: '912345678', show_iban: false, show_mbway: false })).toMatchObject({ iban: '', mbway: '' });
    expect(paymentInfo({ iban: 'PT50', payment_mbway: '912345678' }, { show_iban: false, show_mbway: false })).toMatchObject({ iban: '', mbway: '' });
    expect(paymentInfo({ show_iban: false }, { payment_iban: 'PT50' }).iban).toBe('');
  });
  it('deixa vazios os dados não preenchidos', () => {
    expect(paymentInfo({})).toMatchObject({ iban: '', mbway: '', payment_holder: '', payment_other: '' });
  });
});