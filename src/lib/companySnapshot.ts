// Shared by quote creation, owner preview and public/PDF presentation.
export function companySnapshot(settings: Record<string, any>) {
  return {
    name: settings.company_name || settings.full_name || '',
    nif: settings.company_nif || '', email: settings.company_email || '', phone: settings.company_phone || '',
    address: [settings.company_address, [settings.company_postal_code, settings.company_city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    description: settings.company_description || '',
    license: settings.company_license || '',
    iban: settings.show_iban === false ? '' : settings.payment_iban || '',
    mbway: settings.show_mbway === false ? '' : settings.payment_mbway || '',
    show_iban: settings.show_iban !== false, show_mbway: settings.show_mbway !== false,
    payment_holder: settings.payment_holder || '', payment_other: settings.payment_other || '',
    payment_reference_required: settings.payment_reference_required === true,
    default_signer: settings.default_signer || '', quote_number_prefix: settings.quote_number_prefix || 'ORC',
  };
}

export function paymentInfo(snapshot: Record<string, any>, settings: Record<string, any> = {}) {
  return {
    iban: settings.show_iban === false || snapshot.show_iban === false ? '' : snapshot.iban ?? snapshot.payment_iban ?? settings.payment_iban ?? '',
    mbway: settings.show_mbway === false || snapshot.show_mbway === false ? '' : snapshot.mbway ?? snapshot.payment_mbway ?? settings.payment_mbway ?? '',
    payment_holder: snapshot.payment_holder ?? settings.payment_holder ?? '',
    payment_other: snapshot.payment_other ?? settings.payment_other ?? '',
    payment_reference_required: snapshot.payment_reference_required ?? settings.payment_reference_required ?? false,
  };
}