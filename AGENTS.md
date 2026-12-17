# Architecture rules

- Build channel-tagged quote links through the shared quoteSharing helper; collect only allowlisted attribution in quote_events after analytics consent, never public tokens or client/quote content, so delivery sources remain comparable without exposing private data.

- New-quote photos remain browser-local drafts until the quote is saved, then use the existing private quote-attachments storage and records so detail, public link and PDF share the same attachments.
- Generate landing-page example PDFs and previews with the shared quote renderer and embedded logo assets so examples retain the application's current document design and work offline.
- Quote PDFs use embedded Latin Poppins/Inter fonts and the online quote's service-row and primary/accent colour roles, with print-only spacing for A4 pagination so exports stay visually consistent offline.- Quote presentation templates (layout + extras) live in company_snapshot and per-service `details` in services JSON, so the public RPC and PDF read them without schema changes.

- AI quote prompt: free text is sent to the quote-from-prompt edge function (auth required, store:false) and returned as structured services/materials/extras; nothing is persisted server-side, preserving the local-only quote data rule.

- Scope: Obreiro works only in euros (EUR) and only for Portugal (pt-PT text, NIF, IVA, +351 phones, Portuguese IBAN). Do not add currency or country options.
